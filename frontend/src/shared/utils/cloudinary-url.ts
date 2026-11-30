export function toCloudinaryThumbUrl(url: string, width = 160): string {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  const transform = `f_auto,q_auto,w_${Math.max(32, Math.round(width))},c_fill`;
  if (url.includes(`/upload/${transform}/`)) {
    return url;
  }
  return url.replace('/upload/', `/upload/${transform}/`);
}

export function getCloudinaryUrls(url: string, width = 160): { thumbUrl: string; url: string } {
  return {
    thumbUrl: toCloudinaryThumbUrl(url, width),
    url,
  };
}
