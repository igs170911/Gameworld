/** 包在網頁裡的檔案（data: 網址）變回一串位元組。不用 fetch，有些網站的安全設定會擋 */
export function bytesOf(dataUrl: string): Uint8Array<ArrayBuffer> {
  const text = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}
