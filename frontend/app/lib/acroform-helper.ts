import type { ApplicationFormState, MembershipApplication } from './membership-types';

type AcroformDraft = Omit<ApplicationFormState, 'documents' | 'membershipType'> & {
  membershipType: string;
  profileData?: never;
  firstName?: string;
  lastName?: string;
  documents?: Record<string, string | { url?: string } | File | null>;
};

function isAcroformDraft(app: MembershipApplication | AcroformDraft): app is AcroformDraft {
  return !app.profileData && typeof app.membershipType === 'string' && 'fullName' in app && app.fullName !== undefined;
}

/**
 * Programmatically populates and triggers download of fillable PDF Acroforms
 * for LIFE, REGULAR, ASSOCIATE, or INSTITUTIONAL member application details.
 */
export async function generateAcroform(app: MembershipApplication | AcroformDraft): Promise<void> {
  const isFormState = isAcroformDraft(app);
  const profile = isFormState ? app : app.profileData || {};
  const eduJob = isFormState ? app : app.educationJobData || {};
  const exp = isFormState ? app : app.experienceData || {};
  const refs = isFormState ? app : app.referencesData || {};
  const membershipType = app.membershipType?.toLowerCase() || '';
  let photoUrl = '';

  if (isFormState) {
    const photo = app.documents?.photo_1x1;
    if (photo) {
      photoUrl = typeof photo === 'string' ? photo : ('url' in photo ? photo.url || '' : '');
    }
  } else {
    const photoDoc = app.documents?.find((doc) => doc.documentType === 'photo_1x1');
    if (photoDoc) {
      photoUrl = photoDoc.fileUrl;
    }
  }

  const pdfUrl = `/forms/${
    membershipType === 'life'
      ? 'New LIFE Membership Form Acroform copy.pdf'
      : membershipType === 'institutional'
      ? 'New INSTITUTIONAL Membership Form Acroform.pdf'
      : 'New REGULAR-ASSOCIATE Membership Form Acroform copy.pdf'
  }`;

  // 1. Fetch template bytes
  const response = await fetch(pdfUrl);
  if (!response.ok) {
    throw new Error(`Failed to retrieve PDF template: ${pdfUrl}`);
  }
  const pdfBytes = await response.arrayBuffer();

  // 2. Load PDF document
  const { PDFDocument, StandardFonts } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const form = pdfDoc.getForm();
  type Box = { x: number; y: number; width: number; height: number };
  const endDates: (Box & { text: string })[] = [];
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const characters = new Set(regular.getCharacterSet());
  const needsFallback = (text: string) => Array.from(text).some(char => !characters.has(char.codePointAt(0)!));
  const fallbackFields = new Map<string, string>();

  // pdf-lib's built-in fonts only encode WinAnsi. Use browser font fallback
  // for individual unsupported fields without sending applicant data elsewhere.
  async function renderField(text: string, box: Box, bold = false) {
    const canvas = document.createElement('canvas');
    const scale = 4;
    canvas.width = Math.ceil(box.width * scale);
    canvas.height = Math.ceil(box.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The browser could not render this PDF field.');
    ctx.scale(scale, scale);
    ctx.font = `${bold ? 'bold' : 'normal'} ${Math.min(10, box.height * 0.8)}px sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = bold ? 'center' : 'left';
    ctx.fillText(text, bold ? box.width / 2 : 1, box.height / 2, box.width - 2);
    return pdfDoc.embedPng(canvas.toDataURL('image/png'));
  }

  // Helper to safely set text fields with font size adjustment to prevent overlap
  const safeSet = (fieldName: string, value: unknown) => {
    try {
      const field = form.getTextField(fieldName);
      if (field) {
        const textVal = String(value ?? '').replace(/[\r\n\t]+/g, ' ');
        if (needsFallback(textVal)) {
          fallbackFields.set(fieldName, textVal);
          return;
        }
        try {
          if (textVal.length > 35) {
            field.setFontSize(6.8);
          } else if (textVal.length > 22) {
            field.setFontSize(7.5);
          } else if (textVal.length > 15) {
            field.setFontSize(9.0);
          }
        } catch (fontErr) {
          console.warn(`Could not set font size for "${fieldName}":`, fontErr);
        }
        field.setText(textVal);
      }
    } catch (e) {
      console.warn(`Field "${fieldName}" not set:`, e);
    }
  };

  // Both bundled personal forms reuse one field for two rows. Setting its
  // value would repeat the teaching year in the administrative row.
  const setEndDates = (teaching: string, administrative: string) => {
    if (form.getFieldMaybe('Administrative End Date')) {
      safeSet('Teaching End Date', teaching);
      safeSet('Administrative End Date', administrative);
      return;
    }
    const field = form.getTextField('Teaching End Date');
    field.setText('');
    const rows = field.acroField.getWidgets().map(widget => widget.getRectangle())
      .sort((a, b) => b.y - a.y);
    for (const [index, text] of [teaching, administrative].entries()) {
      if (text && rows[index]) endDates.push({ ...rows[index], text });
    }
  };

  // Helper to draw text on PDFSignature fields since they do not support field.setText()
  const drawSignatureText = async (fieldName: string, text: string) => {
    try {
      const field = form.getField(fieldName);
      if (!field) return;
      
      const widgets = field.acroField.getWidgets();
      if (widgets.length === 0) return;
      
      const widget = widgets[0];
      const rect = widget.getRectangle();
      
      const page = pdfDoc.getPages()[0];
      
      if (needsFallback(text)) {
        page.drawImage(await renderField(text, rect, true), rect);
        return;
      }
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      
      const fontSize = Math.min(10, rect.width / font.widthOfTextAtSize(text, 1));
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const textHeight = font.heightAtSize(fontSize);
      
      page.drawText(text, {
        x: rect.x + (rect.width - textWidth) / 2,
        y: rect.y + (rect.height - textHeight) / 2 + 2,
        size: fontSize,
        font: font,
      });
    } catch (e) {
      console.warn(`Could not draw text on signature field "${fieldName}":`, e);
    }
  };

  // 3. Populate fields based on type
  // The application records submission, but no signature timestamp.
  // Leave Date Signed blank for the person signing the printed copy.

  if (membershipType === 'life' || membershipType === 'regular' || membershipType === 'associate') {
    const derivedName = profile.name || profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(' ') || '';
    safeSet('Name', derivedName);
    safeSet('Email Address', profile.emailAddress || profile.email || '');
    safeSet('Region', profile.region || '');
    safeSet('Home Address', profile.homeAddress || '');
    safeSet('Mobile. No', profile.telMobileNo || profile.phone || '');
    safeSet('Tel. No', profile.telephoneNo || '');

    if (membershipType === 'life' || membershipType === 'regular') {
      safeSet('Where Employed', eduJob.whereEmployed || eduJob.institution || '');
      safeSet('Business Address', eduJob.businessAddress || eduJob.address || '');
      safeSet('Present Position', eduJob.presentPosition || '');
      safeSet('Degree Obtained', eduJob.degreeObtained || '');
      safeSet('Specialization', eduJob.specialization || '');
      safeSet('Institution', eduJob.institution || eduJob.degreeInstitution || '');
      safeSet('Year Obtained', eduJob.yearObtained !== undefined ? String(eduJob.yearObtained) : '');

      // Experience mapping (safely extract first records)
      safeSet('Teaching Experience', exp.teachingExperience?.[0]?.role || '');
      safeSet('Teaching Institution', exp.teachingExperience?.[0]?.institution || '');
      safeSet('Teaching Start Date', exp.teachingExperience?.[0]?.fromYear || '');
      setEndDates(exp.teachingExperience?.[0]?.toYear || '', exp.administrativeExperience?.[0]?.toYear || '');
      safeSet('Administrative Experience', exp.administrativeExperience?.[0]?.role || '');
      safeSet('Administrative Institution', exp.administrativeExperience?.[0]?.institution || '');
      safeSet('Administrative Start Date', exp.administrativeExperience?.[0]?.fromYear || '');

      // Publications
      safeSet('Recent Articles, Researches, Books Written', exp.recentPublications?.[0] || '');
      safeSet('Recent Articles, Researches, Books Written 2', exp.recentPublications?.[1] || '');
      safeSet('Recent Articles, Researches, Books Written 3', exp.recentPublications?.[2] || '');
      safeSet('Recent Articles, Researches, Books Written 4', exp.recentPublications?.[3] || '');

      // Memberships
      safeSet('Membership/Officership in other recognized Association', exp.professionalMemberships?.[0] || '');
      safeSet('Membership/Officership in other recognized Association 2', exp.professionalMemberships?.[1] || '');
      safeSet('Membership/Officership in other recognized Association 3', exp.professionalMemberships?.[2] || '');
    } else {
      // Associate profile mapping
      safeSet('Where Employed', eduJob.institution || '');
      safeSet('Present Position', eduJob.presentPosition || '');
      safeSet('Degree Obtained', eduJob.currentEnrollmentStatus || '');
      safeSet('Year Obtained', eduJob.expectedGraduationYear || '');
      safeSet('Specialization', eduJob.researchInterests || '');
      safeSet('Institution', eduJob.institution || '');

      safeSet('Teaching Experience', exp.teachingExp || '');
      safeSet('Teaching Institution', exp.teachingInst || '');
      safeSet('Teaching Start Date', exp.teachingFrom || '');
      setEndDates(exp.teachingTo || '', exp.adminTo || '');

      safeSet('Administrative Experience', exp.adminExp || '');
      safeSet('Administrative Institution', exp.adminInst || '');
      safeSet('Administrative Start Date', exp.adminFrom || '');

      safeSet('Recent Articles, Researches, Books Written', exp.pub1 || '');
      safeSet('Recent Articles, Researches, Books Written 2', exp.pub2 || '');
      safeSet('Recent Articles, Researches, Books Written 3', exp.pub3 || '');
      safeSet('Recent Articles, Researches, Books Written 4', exp.pub4 || '');

      safeSet('Membership/Officership in other recognized Association', exp.assoc1 || '');
      safeSet('Membership/Officership in other recognized Association 2', exp.assoc2 || '');
      safeSet('Membership/Officership in other recognized Association 3', exp.assoc3 || '');
    }

    // Character references
    safeSet('1st Reference Name', refs.characterReferences?.[0]?.name || refs.ref1Name || '');
    safeSet('1st Reference Position', refs.characterReferences?.[0]?.position || refs.ref1Position || '');
    safeSet('1st Reference Address', refs.characterReferences?.[0]?.address || refs.ref1Address || '');
    safeSet('2nd Reference Name', refs.characterReferences?.[1]?.name || refs.ref2Name || '');
    safeSet('2nd Reference Address', refs.characterReferences?.[1]?.address || refs.ref2Address || '');

    // Set checkboxes for regular-associate template
    if (membershipType === 'regular' || membershipType === 'associate') {
      try {
        if (membershipType === 'regular') {
          form.getCheckBox('Regular Member').check();
        } else {
          form.getCheckBox('Associate Member').check();
        }
      } catch (e) {
        console.warn('Regular/Associate checkbox error:', e);
      }
    }

    await drawSignatureText('Printed Name of Applicant', derivedName);

  } else if (membershipType === 'institutional') {
    safeSet('College/University Name', profile.collegeUniversityName || '');
    safeSet('College Address', profile.institutionAddress || '');
    safeSet('Tel. No', profile.telMobileNo || '');
    safeSet('Mobile. No', profile.phone || '');
    safeSet('Email Address', profile.emailAddress || '');
    safeSet('President of College/University', profile.presidentName || '');
    safeSet('Dean of Graduate School', profile.deanHeadGraduateSchool || '');

    // Year range splitted
    if (eduJob.enrollmentYearRange) {
      const parts = eduJob.enrollmentYearRange.split('-');
      if (parts[0]) safeSet('Starting Year last two digits in year', parts[0].trim().slice(-2));
      if (parts[1]) safeSet('Ending Year last two digits in year', parts[1].trim().slice(-2));
    }

    // Courses
    safeSet('Education Offered', eduJob.educationCoursesOffered?.[0] || '');
    safeSet('Education Offered 2', eduJob.educationCoursesOffered?.[1] || '');
    safeSet('Education Offered 3', eduJob.educationCoursesOffered?.[2] || '');
    safeSet('Graduate Courses Offered', eduJob.graduateCoursesOffered?.[0] || '');
    safeSet('Graduate Courses Offered 2', eduJob.graduateCoursesOffered?.[1] || '');
    safeSet('Graduate Courses Offered 3', eduJob.graduateCoursesOffered?.[2] || '');

    safeSet('Graduate School Faculty Members', eduJob.totalGraduateFaculty !== undefined ? String(eduJob.totalGraduateFaculty) : '');
    safeSet('Graduate School Current Enrolled', eduJob.currentEnrollmentCount !== undefined ? String(eduJob.currentEnrollmentCount) : '');

    // Affiliations
    safeSet('Membership/Officership in other recognized Association', exp.professionalAffiliations?.[0] || '');
    safeSet('Membership/Officership in other recognized Association 2', exp.professionalAffiliations?.[1] || '');
    safeSet('Membership/Officership in other recognized Association 3', exp.professionalAffiliations?.[2] || '');

    // References
    safeSet('1st Reference Name', refs.characterReferences?.[0]?.name || '');
    safeSet('1st Reference Position', refs.characterReferences?.[0]?.position || '');
    safeSet('1st Reference Address', refs.characterReferences?.[0]?.address || '');
    safeSet('2nd Reference Name', refs.characterReferences?.[1]?.name || '');
    safeSet('2nd Reference Address', refs.characterReferences?.[1]?.address || '');

    await drawSignatureText('Printed Name of Applicant', profile.presidentName || profile.deanHeadGraduateSchool || '');
  }

  // 4. Handle 1x1 Photo embedding in PDF (applicable for LIFE / REGULAR / ASSOCIATE)
  if (photoUrl && membershipType !== 'institutional') {
    try {
      const cleanPhotoUrl = photoUrl.startsWith('http') ? photoUrl : `${window.location.origin}${photoUrl}`;
      const imgRes = await fetch(cleanPhotoUrl);
      if (imgRes.ok) {
        const imgBytes = await imgRes.arrayBuffer();
        let img;
        if (cleanPhotoUrl.toLowerCase().endsWith('.png')) {
          img = await pdfDoc.embedPng(imgBytes);
        } else {
          img = await pdfDoc.embedJpg(imgBytes);
        }
        try {
          const button = form.getButton('1x1 Image of Applicant');
          if (button) {
            button.setImage(img);
          }
        } catch (buttonErr) {
          console.warn('1x1 Image of Applicant button field not found in PDF:', buttonErr);
        }
      }
    } catch (photoErr) {
      console.warn('Could not embed photo into Acroform PDF:', photoErr);
    }
  }

  // 5. Flatten form (makes it read-only so values cannot be edited easily in PDF reader)
  for (const [name, text] of fallbackFields) {
    const field = form.getTextField(name);
    const rect = field.acroField.getWidgets()[0].getRectangle();
    field.setImage(await renderField(text, rect));
  }
  form.flatten();
  if (endDates.length) {
    const page = pdfDoc.getPage(0);
    for (const { text, ...box } of endDates) {
      if (needsFallback(text)) {
        page.drawImage(await renderField(text, box), box);
        continue;
      }
      const size = Math.min(9, (box.width - 2) / regular.widthOfTextAtSize(text, 1));
      page.drawText(text, { x: box.x + 1, y: box.y + 2, font: regular, size });
    }
  }

  // 6. Save PDF and trigger browser download
  const filledPdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(filledPdfBytes)], { type: 'application/pdf' });
  const downloadUrl = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = downloadUrl;
  
  const nameSlug = (profile.name || profile.fullName || 'Member').replace(/\s+/g, '_');
  link.download = `PAGE_Membership_Form_${nameSlug}_${membershipType.toUpperCase()}.pdf`;
  
  document.body.appendChild(link);
  link.click();
  
  // Cleanup
  document.body.removeChild(link);
  URL.revokeObjectURL(downloadUrl);
}
