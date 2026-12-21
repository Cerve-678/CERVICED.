import { converse, respond } from "../services/becca/engine";
import { addClientContact } from "../services/databaseService";

jest.mock("../services/databaseService", () => ({
  getMyProviderProfile: jest.fn(async () => ({ id: "studio", user_id: "owner" })),
  addClientContact: jest.fn(async () => true),
}));

const provider = { hat: "provider" as const, bookings: [], userId: "owner" };
const details = "Amélie O’Neil, Amelie+work@example.com, 07700 900123";
const message = "Add a new client " + details;
beforeEach(() => jest.clearAllMocks());

test("a provider can give details on the next turn and explicitly confirm once", async () => {
  const first = await converse({ ...provider, message: "add a cleint" });
  expect(first.message.content).toContain("email and mobile");
  const review = await respond({ ...provider, conversation: first.context, message: details });
  expect(review.content).toContain("Amélie O’Neil");
  expect(addClientContact).not.toHaveBeenCalled();
  const token = review.suggestions![0]!.data!.message!;
  const result = await respond({ ...provider, message: token });
  expect(result.content).toContain("Saved");
  await respond({ ...provider, message: token });
  expect(addClientContact).toHaveBeenCalledTimes(1);
  expect(addClientContact).toHaveBeenCalledWith("studio", {
    name: "Amélie O’Neil", email: "amelie+work@example.com", phone: "07700 900123",
  });
});

test.each(["cancel", "switch", "client"])("prevents writes on %s", async mode => {
  const review = await respond({ ...provider, message });
  const token = review.suggestions![0]!.data!.message!;
  if (mode === "cancel") await respond({ ...provider, message: review.suggestions![1]!.data!.message! });
  await respond({ ...provider, message: token, userId: mode === "switch" ? "other" : "owner",
    hat: mode === "client" ? "client" : "provider" });
  expect(addClientContact).not.toHaveBeenCalled();
});

test("invalid contact details cannot be saved", async () => {
  const reply = await respond({ ...provider, message: "Add client Alice alice@example.com 123" });
  expect(reply.content).toContain("email and mobile");
  expect(reply.suggestions?.some(s => s.text === "Save client")).toBeFalsy();
});

test("a duplicate is left alone", async () => {
  jest.mocked(addClientContact).mockResolvedValueOnce(false);
  const review = await respond({ ...provider, message });
  const result = await respond({ ...provider, message: review.suggestions![0]!.data!.message! });
  expect(result.content).toContain("already in Clientele");
});

const now = new Date(2026, 11, 20, 10);
test.each([["no", "none"], ["Part paid", "partial"], ["Paid in full", "full"]])("booking carries date, time and %s into review", async (answer, collection) => {
  const start = await converse({ ...provider, now, message: "add a booking for a client" });
  expect(start.message.content).toContain("date and time");
  const date = await converse({ ...provider, now, message: "tomorrow", conversation: start.context });
  expect(date.message.content).toContain("What time");
  const time = await converse({ ...provider, now, message: "2:30 pm", conversation: date.context });
  expect(time.message.content).toContain("collected payment");
  const end = await converse({ ...provider, now, message: answer, conversation: time.context });
  expect(end.message.suggestions![0]!.data).toMatchObject({
    screen: "addBooking", params: { date: "2026-12-21", time: "14:30", collection },
  });
});

test("booking accepts a date and time together and rejects past times", async () => {
  const first = await converse({ ...provider, now, message: "add a booking today at 9am" });
  expect(first.message.content).toContain("future time");
  const next = await converse({ ...provider, now, message: "24/12/2026 16:30", conversation: first.context });
  expect(next.message.content).toContain("2026-12-24 at 16:30");
});
