export const featuredFormats = ["image/jpeg", "image/png", "image/webp"];

export function fileProblem(file: Pick<File, "type" | "size">, featured: boolean) {
  if (!file.size) return "This file is empty. Choose another file.";
  if (featured && !featuredFormats.includes(file.type)) return "Choose a JPG, PNG or WebP image.";
  const limit = featured ? 10 : 50;
  if (file.size > limit * 1024 * 1024) return "This file exceeds " + limit + " MB. Choose a smaller file.";
  return "";
}
