export const MOCK_PERIOD = {
  fromDate: '2025-12-01',
  toDate: '2025-12-07',
};

export const MOCK_STAFF = [
  {_id: 'demo-rohit', name: 'Rohit Kumar', phone: '9876500001', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-ankit', name: 'Ankit Sharma', phone: '9876500002', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-sujata', name: 'Sujata Das', phone: '9876500003', workType: 'Receptionist', perDaySalary: 1400, isActive: true, isMockData: true},
  {_id: 'demo-vikas', name: 'Vikas Singh', phone: '9876500004', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-priya', name: 'Priya Menon', phone: '9876500005', workType: 'Receptionist', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-arjun', name: 'Arjun Pal', phone: '9876500006', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-neha', name: 'Neha Roy', phone: '9876500007', workType: 'Cleaner', perDaySalary: 1000, isActive: true, isMockData: true},
  {_id: 'demo-rakesh', name: 'Rakesh Tiwari', phone: '9876500008', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
  {_id: 'demo-deepa', name: 'Deepa Nair', phone: '9876500009', workType: 'Receptionist', perDaySalary: 1400, isActive: true, isMockData: true},
  {_id: 'demo-amit', name: 'Amit Das', phone: '9876500010', workType: 'Trainer', perDaySalary: 2000, isActive: true, isMockData: true},
];

const SAMPLE_WEEK = [
  '2025-12-01',
  '2025-12-02',
  '2025-12-03',
  '2025-12-04',
  '2025-12-05',
  '2025-12-06',
  '2025-12-07',
];

const SAMPLE_STATUSES = {
  'demo-rohit': ['present', 'present', 'late', 'present', 'present', 'present', 'present'],
  'demo-ankit': ['present', 'present', 'present', 'present', 'absent', 'absent', 'absent'],
  'demo-sujata': ['present', 'present', 'half-day', 'present', 'present', 'present', 'present'],
  'demo-vikas': ['present', 'late', 'present', 'present', 'present', 'present', 'present'],
  'demo-priya': ['present', 'present', 'present', 'present', 'present', 'present', 'present'],
  'demo-arjun': ['present', 'present', 'present', 'absent', 'present', 'present', 'present'],
  'demo-neha': ['present', 'present', 'present', 'present', 'present', 'present', 'present'],
  'demo-rakesh': ['present', 'present', 'present', 'present', 'present', 'late', 'present'],
  'demo-deepa': ['present', 'half-day', 'present', 'present', 'present', 'present', 'present'],
  'demo-amit': ['present', 'present', 'absent', 'absent', 'absent', 'present', 'present'],
};

const LATE_MINUTES = {
  'demo-rohit:2025-12-03': 20,
  'demo-vikas:2025-12-02': 50,
  'demo-rakesh:2025-12-06': 75,
};

export const MOCK_ATTENDANCE_RECORDS = MOCK_STAFF.flatMap((staff) =>
  SAMPLE_WEEK.map((date, index) => {
    const key = `${staff._id}:${date}`;
    return {
      _id: `demo-attendance-${staff._id}-${date}`,
      staffId: staff._id,
      date,
      status: SAMPLE_STATUSES[staff._id][index],
      lateMinutes: LATE_MINUTES[key],
      note: '',
    };
  }),
);

export const MOCK_SALARY_PAYMENTS = [
  {_id: 'demo-payment-1', staffId: 'demo-rohit', amount: 6000, date: '2025-12-05', note: 'First installment'},
  {_id: 'demo-payment-2', staffId: 'demo-ankit', amount: 2500, date: '2025-12-06', note: 'Advance'},
  {_id: 'demo-payment-3', staffId: 'demo-sujata', amount: 3000, date: '2025-12-04', note: 'Weekly payment'},
  {_id: 'demo-payment-4', staffId: 'demo-vikas', amount: 4000, date: '2025-12-07', note: ''},
  {_id: 'demo-payment-5', staffId: 'demo-priya', amount: 7000, date: '2025-12-07', note: 'Part payment'},
  {_id: 'demo-payment-6', staffId: 'demo-neha', amount: 8000, date: '2025-12-02', note: 'Payment in advance'},
  {_id: 'demo-payment-7', staffId: 'demo-rakesh', amount: 2000, date: '2025-12-03', note: ''},
  {_id: 'demo-payment-8', staffId: 'demo-amit', amount: 5000, date: '2025-12-01', note: 'First installment'},
];
