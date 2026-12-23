// Takes every tag out of some HTML, going again until nothing changes, so no tag can form from what's left.
export const withoutTags = (html) => {
  let text = html;
  let before;
  do {
    before = text;
    text = text.replace(/<[^>]+>/g, "");
  } while (text !== before);
  return text;
};
