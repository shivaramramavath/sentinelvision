export interface SanitizedImage {
  data: Buffer;
  width: number;
  height: number;
  sha256: string;
}

export interface IImageSanitizer {
  sanitize(input: Buffer): Promise<SanitizedImage>;
}
