import { chatWhen, hintLine, usedLine } from "../words";

const NOW = new Date(2026, 11, 20, 18, 0);

it("says when a chat was last asked in", () => {
  expect(chatWhen(new Date(2026, 11, 20, 16, 30).toISOString(), NOW)).toBe(
    "today at 16:30",
  );
  expect(chatWhen(new Date(2026, 11, 19, 9, 0).toISOString(), NOW)).toBe(
    "yesterday",
  );
  expect(chatWhen(new Date(2026, 11, 16, 9, 0).toISOString(), NOW)).toBe(
    "16 Dec",
  );
});

it("counts questions and pages in words", () => {
  expect(hintLine(18, null, NOW)).toBe(
    "Answers come from the post and the web, with links. 18 questions left today.",
  );
  expect(hintLine(0, null, NOW)).toBe(
    "You've asked today's questions. You can ask more within 24 hours.",
  );
  expect(usedLine([{ number: 1, name: "a", url: "https://a" }])).toBe(
    "Answered from the post",
  );
  expect(
    usedLine([
      { number: 1, name: "a", url: "https://a" },
      { number: 2, name: "b", url: "https://b" },
    ]),
  ).toBe("Used the post and 1 web page");
});
