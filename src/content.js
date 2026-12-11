// All of the site's editable content in one place: text, contact details, numbers and projects.
// The build (scripts/render.mjs) writes it into the page, and cv.js uses it for the PDF CV.
// Leave a field empty ('' or []) and the part that uses it is hidden — nothing is made up to fill it.

export const SITE = {
  url: 'https://raoali-accounting.vercel.app',
  name: 'Rao Ali Badar',
  positioning: 'Accounts & CRM Assistant for small businesses',
  intro: 'Accounting & Finance graduate from Pakistan. I reconcile bank statements to the general ledger, run invoicing and payment follow-ups, and keep client records in the CRM.',
  badges: ['Open to new opportunities', 'Available for remote work · PKT (UTC+5)'],
  email: 'raoalibadar6@gmail.com',
  phone: { display: '0318 0641366', tel: '+923180641366' },
  whatsapp: '923180631366',   // international format without "+" or spaces, e.g. '923180641366' — the WhatsApp buttons appear once this is set
  calendly: '',   // e.g. 'https://calendly.com/your-name/30min' — the "Book a call" buttons appear once this is set
  formspree: '',  // e.g. 'https://formspree.io/f/abcdwxyz' — without it the contact form opens the visitor's email app
  linkedin: 'https://www.linkedin.com/in/rao-ali-badar-051594355/',
  instagram: 'https://www.instagram.com/raoali.31/',
  ticker: ['Dr = Cr ✓', 'Bank Rec ✓', 'Month-end Close ✓', 'Variance 2.4%', 'Invoices Sent ✓'],
  seo: {
    title: 'Rao Ali Badar — Accounts & CRM Assistant | Pakistan',
    description: 'Rao Ali Badar, Accounts & CRM Assistant in Pakistan: bank reconciliation, general ledger, invoicing and CRM records for small businesses. Remote.',
  },
};

// Accounting skills from the CV. The Toolkit marquee, the "In short" count and the PDF CV all read this list.
export const SKILLS = ['Bank reconciliation', 'General ledger', 'Financial statement analysis', 'Cash flow management', 'Inventory accounting', 'Expense reports', 'Regulatory compliance', 'Data collection and sampling', 'Data entry', 'Professional judgement', 'Microsoft Excel (advanced)'];

// Software, grouped. The Toolkit cards and the "In short" tool count are built from it.
export const TOOLS = [
  { group: 'CRM', tools: ['HubSpot', 'Zoho CRM', 'GoHighLevel'] },
  { group: 'Billing & payments', tools: ['Stripe', 'HoneyBook', 'Dubsado'] },
  { group: 'Projects & support', tools: ['Jira', 'Confluence', 'Trello', 'Intercom', 'Slack'] },
  { group: 'Records & data', tools: ['Microsoft Excel (advanced)', 'Google Workspace', 'Baserow', 'Retool', 'Auth0'] },
];

// Roles from the CV. No employer names: the owner asked that the site and the CV never name them.
// Bullets with real numbers read best: replace a point with one that has a figure when you have it.
export const EXPERIENCE = [
  {
    role: 'Assistant Accountant', dates: 'Nov 2024 – Mar 2025',
    points: [
      'Assisted with the preparation of year-end accounts, working closely with accountants to compile the financial statements.',
      'Gathered all banking transactions from statements, recorded them in Excel and reconciled the balances.',
      'Reviewed and reconciled the general ledger, posted financial data in Excel spreadsheets and managed inventory records.',
    ],
  },
  {
    role: 'Financial Analyst', dates: 'Feb 2020 – Jun 2021',
    points: [
      'Assisted in budget preparation, variance analysis and cost tracking for project managers and the finance department.',
      'Coordinated with external auditors during annual audits, providing documentation and following internal control procedures.',
      'Monitored project expenditure and issued client invoices against project milestones and contracts, reducing payment delays.',
    ],
  },
];

// The ink mark beside the "What I do" list (scripts/ink-svg.mjs):
// 'stamp' | 'ledger' | 'signature' | 'chart' | 'original'. Preview another without editing: add ?ink=ledger to the URL.
export const INK_VARIANT = 'stamp';

export const EDUCATION = [
  { degree: 'Associate Degree in Accounting & Finance', school: 'Government College University Faisalabad', years: '2022 – 2024', year: '2024' },
  { degree: 'FSc', school: 'Superior College, Depalpur Campus', years: '2019 – 2021' },
  { degree: 'Matriculation', school: 'Allied School, Depalpur Campus', years: '2019' },
];

// Add a certificate like this and the "Certifications & learning" section appears:
// { name: 'Excel for Accounting', issuer: 'Coursera', year: '2025', url: 'https://coursera.org/verify/...' }
export const CERTIFICATIONS = [];

// Real quotes only. Add one like this and the "What clients say" section appears:
// { quote: '...', name: 'Full Name', role: 'Operations Manager', company: 'Company' }
export const TESTIMONIALS = [];

export const CV_SUMMARY = 'Finance professional with experience in managing accounts payable and receivable, reconciling bank statements and preparing financial reports. Skilled in accounting software and in keeping accurate records, and in supporting the month-end close. Strong analytical skills, with care for financial regulations and company policies.';

// The rolodex in Services (five cards).
export const SERVICES = [
  { title: 'Invoicing & Billing', text: 'Invoices drawn up from the contract, a fixed monthly billing cycle, and every charge traceable to its source.', tags: ['Invoices', 'Monthly billing', 'Follow-ups'] },
  { title: 'Financial Records', text: 'Transactions and expenses recorded as they happen and checked against the bank, ready for an auditor to pick up.', tags: ['Records', 'Transactions', 'Expenses'] },
  { title: 'CRM & Automation', text: 'CRM workflows that send the reminders, move the deals and create the tasks nobody should be doing by hand.', tags: ['Workflows', 'Automation', 'Configuration'] },
  { title: 'Customer Data', text: 'One record per client with the full history of calls and emails, so sales, support and accounts see the same thing.', tags: ['Client records', 'Cleanup', 'Communication'] },
  { title: 'Reporting', text: 'Spreadsheets and CRM exports turned into a monthly summary a manager can read in five minutes.', tags: ['Reports', 'Spreadsheets', 'Process improvement'] },
];

// The two cream cards under the rolodex.
export const OPS = [
  {
    title: 'Financial operations, <em>done</em> carefully.',
    text: 'The day-to-day work I do to keep money moving correctly: invoices out on time, payments followed up and records ready to reconcile.',
    items: [
      ['Invoice preparation & management', 'Invoices issued on time and tracked through to payment.'],
      ['Billing & payment tracking', 'Monitoring what’s billed, paid and outstanding.'],
      ['Financial record maintenance', 'Up-to-date records that are easy to review.'],
      ['Transaction & expense tracking', 'Recording and categorising transactions and expenses.'],
      ['Data verification', 'Cross-checking figures before they reach a report.'],
      ['Spreadsheet management', 'Structured, well-maintained spreadsheets and trackers.'],
      ['Financial reporting support', 'Preparing the data and summaries behind financial reports.'],
      ['Monthly billing operations', 'Running recurring billing cycles on the same date every month.'],
      ['Follow-ups & reconciliation support', 'Chasing overdue payments and helping match records to statements.'],
    ],
  },
  {
    title: 'CRM systems that <em>stay</em> clean.',
    text: 'I look after the CRM behind a small business: how it is set up, what goes into it and what comes out of it as reports.',
    items: [
      ['CRM administration & configuration', 'Setting up fields, stages, users and views so the system matches how the business actually works.'],
      ['Customer & client records', 'Creating, updating and maintaining complete client profiles.'],
      ['Data entry & cleanup', 'Removing duplicates, fixing errors and standardising records.'],
      ['Customer interactions', 'Logging calls, emails and follow-ups so no conversation is lost.'],
      ['Leads & activity tracking', 'Tracking leads, clients and business activities through each stage.'],
      ['Business process automation', 'Automated workflows for the steps that repeat every week.'],
      ['Reporting & data checks', 'Producing reports and keeping the data underneath them trustworthy.'],
      ['Better support & operations', 'Clean CRM data, so support can answer a client without asking twice.'],
    ],
    note: '<b>HubSpot and Zoho CRM:</b> on client projects I built the workflows, automated the steps that repeat and brought each client’s details into a single record.',
  },
];

// Selected work: four case studies. kind is 'Client work' or 'Demonstration'.
// result: one line with a number. Empty = the Result row is not shown.
// sample: a small CSV built into the page as a download (sample data, labelled as such).
export const CASES = [
  {
    title: 'CRM management', kind: 'Client work', mock: 'crm',
    problem: 'Follow-ups were done by hand and client details sat in more than one place, so nobody had the full picture of a client.',
    did: 'Set up CRM workflows around each client’s real process, automated the repetitive steps, and moved client records into one source.',
    tools: ['HubSpot', 'Zoho CRM', 'GoHighLevel'],
    result: '', // add a real figure, e.g. how many records were cleaned or how many hours a week the automation saves
  },
  {
    title: 'Bank reconciliation in Excel', kind: 'Demonstration', mock: 'bankrec',
    problem: 'At month end the bank balance and the cash book don’t agree, and nobody knows which lines cause the gap.',
    did: 'Recorded each statement line in Excel, matched it to its ledger entry, listed the timing differences and flagged the duplicate posting.',
    tools: ['Microsoft Excel', 'Bank statement', 'General ledger'],
    result: 'Sample file: 8 of 8 statement lines matched, 1 duplicate removed, difference 0.00',
    sample: {
      file: 'bank-reconciliation-sample.csv',
      rows: [
        ['SAMPLE DATA', '', '', '', ''],
        ['Date', 'Description', 'Bank amount', 'Ledger amount', 'Status'],
        ['01-Mar', 'Opening balance', '120000.00', '120000.00', 'Matched'],
        ['03-Mar', 'Client receipt INV-104', '45000.00', '45000.00', 'Matched'],
        ['05-Mar', 'Office rent', '-30000.00', '-30000.00', 'Matched'],
        ['09-Mar', 'Supplier payment', '-12500.00', '-12500.00', 'Matched'],
        ['09-Mar', 'Supplier payment (posted twice)', '', '-12500.00', 'Duplicate - removed'],
        ['14-Mar', 'Client receipt INV-107', '28000.00', '28000.00', 'Matched'],
        ['20-Mar', 'Utilities', '-6200.00', '-6200.00', 'Matched'],
        ['27-Mar', 'Bank charges', '-450.00', '-450.00', 'Matched'],
        ['31-Mar', 'Salaries', '-60000.00', '-60000.00', 'Matched'],
        ['', 'Closing balance', '83850.00', '83850.00', 'Difference 0.00'],
      ],
    },
  },
  {
    title: 'Budget vs actual variance report', kind: 'Demonstration', mock: 'variance',
    problem: 'Project managers only found out a cost line had run over budget after the month was closed.',
    did: 'Put budget and actual side by side for each cost line, worked out the variance in amount and %, and marked any line more than 5% over.',
    tools: ['Microsoft Excel', 'Google Sheets'],
    result: 'Sample file: 5 cost lines, total variance 2.4%, 1 line over the 5% limit',
    sample: {
      file: 'budget-vs-actual-sample.csv',
      rows: [
        ['SAMPLE DATA', '', '', '', ''],
        ['Cost line', 'Budget', 'Actual', 'Variance', 'Variance %'],
        ['Salaries', '300000', '300000', '0', '0.0%'],
        ['Rent', '60000', '60000', '0', '0.0%'],
        ['Travel', '40000', '49000', '9000', '22.5%'],
        ['Software', '25000', '24700', '-300', '-1.2%'],
        ['Marketing', '75000', '78300', '3300', '4.4%'],
        ['Total', '500000', '512000', '12000', '2.4%'],
      ],
    },
  },
  {
    title: 'Billing & invoicing workflow', kind: 'Demonstration', mock: 'invoice',
    problem: 'Recurring clients were billed on different days and overdue invoices were noticed weeks late.',
    did: 'Built one tracker for every recurring client, a fixed billing date each month, and a weekly look at anything overdue.',
    tools: ['Stripe', 'HoneyBook', 'Spreadsheets'],
    result: 'Sample tracker: 6 invoices on one billing date, 5 paid, 1 overdue flagged on day 7',
    sample: {
      file: 'invoice-tracker-sample.csv',
      rows: [
        ['SAMPLE DATA', '', '', '', ''],
        ['Invoice', 'Client', 'Issued', 'Amount', 'Status'],
        ['INV-101', 'Client A', '01-Apr', '18000', 'Paid'],
        ['INV-102', 'Client B', '01-Apr', '24000', 'Paid'],
        ['INV-103', 'Client C', '01-Apr', '9500', 'Paid'],
        ['INV-104', 'Client D', '01-Apr', '45000', 'Paid'],
        ['INV-105', 'Client E', '01-Apr', '12000', 'Overdue - reminder sent day 7'],
        ['INV-106', 'Client F', '01-Apr', '30000', 'Paid'],
      ],
    },
  },
];

// Counts used in the page ("In short", Toolkit cards). Always derived from the lists above.
export const COUNTS = {
  roles: EXPERIENCE.length,
  skills: SKILLS.length,
  tools: TOOLS.reduce((n, g) => n + g.tools.length, 0),
};
