declare const UpcomingBooking: {
  updateSnapshot(props: {
    day: string;
    month: string;
    service: string;
    provider: string;
    time: string;
    status: string;
  }): void;
};
export default UpcomingBooking;
