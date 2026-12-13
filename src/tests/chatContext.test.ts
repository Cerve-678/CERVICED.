import {
  chatAnswersFor,
  hasChatInfo,
  nextChatBooking,
  pounds,
  servicePriceLine,
} from '../features/messaging/chatContext';
import type { ChatBooking } from '../services/databaseService';
import type { PolicyDisplayRow } from '../utils/policyDisplay';

function booking(over: Partial<ChatBooking>): ChatBooking {
  return {
    id: 'b1',
    service_name_snapshot: 'Gel Manicure',
    booking_date: '2026-12-20',
    booking_time: '14:30:00',
    status: 'confirmed',
    amount_paid: 0,
    payment_status: null,
    policy_snapshot: null,
    policy_accepted_at: null,
    patch_test_required: null,
    ...over,
  };
}

describe('nextChatBooking', () => {
  const now = new Date('2026-12-13T12:00:00');

  it('picks the soonest appointment still to come', () => {
    const later = booking({ id: 'later', booking_date: '2026-12-28' });
    const sooner = booking({ id: 'sooner', booking_date: '2026-12-15' });
    expect(nextChatBooking([later, sooner], now)?.id).toBe('sooner');
  });

  it('skips cancelled, finished and missed appointments', () => {
    const rows = (['cancelled', 'completed', 'no_show', 'provider_no_show'] as const).map((status) => booking({ status }));
    expect(nextChatBooking(rows, now)).toBeNull();
  });

  it('keeps one that started a little while ago in view, but not yesterday\'s', () => {
    const justStarted = booking({ id: 'now', booking_date: '2026-12-13', booking_time: '10:30:00', status: 'in_progress' });
    const yesterday = booking({ id: 'old', booking_date: '2026-12-12' });
    expect(nextChatBooking([yesterday, justStarted], now)?.id).toBe('now');
    expect(nextChatBooking([yesterday], now)).toBeNull();
  });

  it('counts a request still waiting to be accepted', () => {
    expect(nextChatBooking([booking({ status: 'pending' })], now)?.status).toBe('pending');
  });
});

describe('chatAnswersFor', () => {
  const rows: PolicyDisplayRow[] = [
    { icon: 'card-outline', label: 'Deposit', value: '£10 deposit' },
    { icon: 'time-outline', label: 'Cancellation', value: "24 hours' notice", notes: ['Text me if you are ill'] },
    { icon: 'calendar-outline', label: 'Reschedule', value: 'Up to 2 times' },
  ];

  it('answers from the provider\'s own FAQ first', () => {
    const answers = chatAnswersFor('patchTest', {
      faq: [
        { question: 'Do I need a patch test?', answer: 'Yes, 48 hours before lashes.' },
        { question: 'Where do I park?', answer: 'On Mill Street.' },
      ],
    }, rows);
    expect(answers).toEqual([{ heading: 'Do I need a patch test?', text: 'Yes, 48 hours before lashes.' }]);
  });

  it('uses the same policy lines their page shows, with their notes', () => {
    expect(chatAnswersFor('cancelBooking', {}, rows)).toEqual([
      { heading: 'Cancellation', text: "24 hours' notice\nText me if you are ill" },
    ]);
    expect(chatAnswersFor('payment', {}, rows).map((a) => a.heading)).toEqual(['Deposit']);
  });

  it('finds a Custom section named for it', () => {
    const answers = chatAnswersFor('locationAccess', { custom: [{ title: 'Parking', body: 'Free after 6pm.' }] }, []);
    expect(answers).toEqual([{ heading: 'Parking', text: 'Free after 6pm.' }]);
  });

  it('falls back to their Aftercare and Key Information sections', () => {
    expect(chatAnswersFor('aftercare', { aftercare: ' Keep dry for 24h. ' }, [])[0]?.text).toBe('Keep dry for 24h.');
    expect(chatAnswersFor('beforeBook', { keyInfo: 'Arrive with clean nails.' }, [])[0]?.heading).toBe('Key Information');
  });

  it('says nothing when they have not covered it, so the chip just drafts the question', () => {
    expect(chatAnswersFor('patchTest', { faq: [{ question: 'Where do I park?', answer: 'Mill St.' }] }, rows)).toEqual([]);
  });
});

describe('hasChatInfo', () => {
  it('is false for a provider who has written nothing', () => {
    expect(hasChatInfo({}, [])).toBe(false);
    expect(hasChatInfo({ keyInfo: '   ' }, [])).toBe(false);
  });
  it('is true once there is a policy line or a section', () => {
    expect(hasChatInfo({}, [{ icon: 'card-outline', label: 'Deposit', value: '£10' }])).toBe(true);
    expect(hasChatInfo({ faq: [{ question: 'Q', answer: 'A' }] }, [])).toBe(true);
  });
});

describe('prices on a service card', () => {
  it('formats pounds', () => {
    expect(pounds(45)).toBe('£45');
    expect(pounds(45.5)).toBe('£45.50');
  });
  it('shows a range and the duration', () => {
    expect(servicePriceLine(45, 60, 90)).toBe('£45–£60 · 1h 30min');
    expect(servicePriceLine(45, null, 30)).toBe('£45 · 30 min');
    expect(servicePriceLine(null, null, null)).toBe('');
  });
});
