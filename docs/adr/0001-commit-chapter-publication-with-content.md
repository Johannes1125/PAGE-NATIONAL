# Commit Regional Chapter publication with content

The Chapter Wizard currently saves content and changes publication status in separate requests on some edit paths, so a failed publication can leave the content saved. We decided that Save & Publish will commit the chapter content, status, and publication date in one backend transaction so the save has one outcome. The server will enforce Published Chapter visibility for public lists and detail pages so unpublishing takes effect for direct links as well as directory listings.

## Consequences

An ordinary content save preserves the status at the time of the write. If an admin unpublishes a chapter while another admin is editing it, the later content save leaves the chapter in draft. Saving edits to an Archived Chapter likewise leaves it archived. Publishing either a draft or an archived chapter requires an explicit action and starts a new Chapter Publication Date.
