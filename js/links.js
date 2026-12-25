export function boxLink(baseUrl, id) {
  return `${baseUrl.split('#')[0]}#box=${id}`;
}

export function parseBoxId(text) {
  return /#box=([\w-]+)$/.exec(text)?.[1] ?? null;
}

export function nextBoxNumber(boxes) {
  return boxes.reduce((max, box) => Math.max(max, box.number), 0) + 1;
}
