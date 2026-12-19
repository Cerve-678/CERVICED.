/**
 * Bank holidays in England and Wales, as YYYY-MM-DD, from
 * https://www.gov.uk/bank-holidays.json (read 2026-12-19). A holiday that
 * falls on a weekend is listed on the weekday it's taken. Banks don't pay out
 * on these days.
 *
 * GOV.UK publishes about three years ahead. Add later years, and any one-off
 * holiday, from the same page: a missing date is treated as a working day.
 */
export const UK_BANK_HOLIDAYS: ReadonlySet<string> = new Set([
  '2026-12-25', '2026-12-28',
  '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28',
  '2028-01-03', '2028-04-14', '2028-04-17', '2028-05-01', '2028-05-29', '2028-08-28', '2028-12-25', '2028-12-26',
  '2029-01-01', '2029-03-30', '2029-04-02', '2029-05-07', '2029-05-28', '2029-08-27', '2029-12-25', '2029-12-26',
]);
