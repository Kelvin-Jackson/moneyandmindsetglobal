export interface Service {
  slug: string;
  icon: string;
  title: string;
  description: string;
  detail: string;
  audience: string;
  items: string[];
  outcomes: string[];
}

export const serviceCatalog: Service[] = [
  {
    slug: 'personal-finance',
    icon: 'fas fa-wallet',
    title: 'Personal Finance',
    description: 'We simplify financial concepts to help you make confident decisions.',
    detail: 'Build a practical plan for managing your money today while making steady progress toward long-term security. We help you understand where your money goes, set priorities, and turn financial goals into manageable habits.',
    audience: 'Individuals and families who want more clarity around everyday money decisions, savings, debt, and future plans.',
    items: ['Budgeting & savings strategies', 'Managing expenses', 'Understanding inflation & debt', 'Building emergency funds', 'Financial planning for young adults'],
    outcomes: ['A clear picture of income, spending, and priorities', 'A realistic budget and savings plan', 'Practical next steps for debt and emergency savings'],
  },
  {
    slug: 'investing-insights',
    icon: 'fas fa-chart-line',
    title: 'Investing Insights',
    description: 'Clear, actionable lessons for beginners and young professionals.',
    detail: 'Understand common investment options and how to evaluate them in light of your goals, time horizon, and comfort with risk. Our educational guidance helps you make informed choices without promising returns or overlooking uncertainty.',
    audience: 'First-time investors and professionals who want a stronger foundation for long-term wealth building.',
    items: ['Stocks, bonds, and mutual funds', 'ETFs and REITs', 'Long-term wealth building', 'Investment risks vs returns', 'How to start investing with little money', 'Money market funds and treasury instruments'],
    outcomes: ['A stronger understanding of investment choices', 'A framework for comparing risk, time horizon, and goals', 'Confidence to ask informed questions before investing'],
  },
  {
    slug: 'innovation-future-trends',
    icon: 'fas fa-lightbulb',
    title: 'Innovation & Future Trends',
    description: 'How innovation shapes wealth, careers, and business opportunities.',
    detail: 'Explore how technology and changing markets affect the way people work, build businesses, and manage money. We turn emerging ideas into understandable context so you can assess opportunities thoughtfully.',
    audience: 'Curious professionals, founders, and students looking to understand changing industries and new opportunities.',
    items: ['Emerging technologies', 'Digital entrepreneurship', 'Fintech and digital payments', 'Global business trends', 'Disruptive ideas shaping the future of work'],
    outcomes: ['A clearer view of trends relevant to your goals', 'Ideas for adapting skills and business plans', 'A practical way to evaluate emerging opportunities'],
  },
  {
    slug: 'entrepreneurship-business-growth',
    icon: 'fas fa-rocket',
    title: 'Entrepreneurship & Business Growth',
    description: 'Practical guidance to start, strengthen, and scale a business.',
    detail: 'Move from an early idea to a more structured venture with guidance on validating your offer, reaching customers, and planning for sustainable growth. Build the foundations before taking on new costs or commitments.',
    audience: 'Aspiring entrepreneurs, small-business owners, and founders preparing for their next stage of growth.',
    items: ['Business ideas for students', 'How to start a small business', 'Branding & marketing', 'Business financing', 'Side hustles and digital income streams'],
    outcomes: ['A more focused business idea and customer proposition', 'A foundation for simple financial and operating plans', 'A prioritized set of next steps for growth'],
  },
  {
    slug: 'student-loans-financial-aid',
    icon: 'fas fa-graduation-cap',
    title: 'Student Loans & Financial Aid',
    description: 'Understand and navigate educational financing.',
    detail: 'Make education costs easier to understand by reviewing funding routes, planning a student budget, and preparing for repayment obligations. We help you approach available options with clear questions and realistic expectations.',
    audience: 'Students, recent graduates, and families planning for education expenses.',
    items: ['HELB loans & repayment strategies', 'Scholarships and grants', 'Managing student debt', 'Budgeting as a student', 'Funding your education without stress'],
    outcomes: ['A clearer view of education funding options', 'A manageable student budget', 'A practical plan for understanding and preparing for repayment'],
  },
  {
    slug: 'career-development',
    icon: 'fas fa-briefcase',
    title: 'Career Development',
    description: 'Build strong, impactful careers.',
    detail: 'Strengthen the skills and decisions that support a fulfilling career. From planning your next move to presenting your experience, we help you connect professional growth with your personal and financial goals.',
    audience: 'Students, job seekers, and professionals navigating a career change or progression.',
    items: ['CV writing & interview tips', 'Career planning', 'Skills needed in the modern workplace', 'Leadership & communication skills', 'Balance work, money, and personal life'],
    outcomes: ['A more intentional career direction', 'Stronger preparation for applications and interviews', 'A plan to build relevant skills over time'],
  },
  {
    slug: 'money-mindset-personal-growth',
    icon: 'fas fa-brain',
    title: 'Money Mindset & Personal Growth',
    description: 'Build a mindset that supports thoughtful financial decisions and lasting progress.',
    detail: 'Explore the beliefs and habits that influence your relationship with money. Develop practical routines for setting goals, staying consistent, and responding to setbacks without shame or unrealistic promises.',
    audience: 'People who want to build healthier financial habits and feel more confident taking action.',
    items: ['Discipline & consistency', 'Goal setting', 'Confidence building', 'Overcoming financial fear', 'Developing sustainable habits'],
    outcomes: ['Meaningful goals broken into achievable steps', 'Habits that support consistent progress', 'More confidence reviewing setbacks and adjusting plans'],
  },
  {
    slug: 'global-perspectives',
    icon: 'fas fa-globe',
    title: 'Global Perspectives',
    description: 'Financial and entrepreneurial insights from Africa and emerging markets.',
    detail: 'Put local decisions in a wider context by learning about economic changes, regional opportunities, and the realities of cross-border business and finance. Our focus is on informed perspectives, not one-size-fits-all answers.',
    audience: 'Entrepreneurs and professionals interested in regional and international markets.',
    items: ['Economic trends', 'Market opportunities', 'Cross-border finance insights', 'Real success stories'],
    outcomes: ['A broader perspective on market developments', 'Better questions for assessing regional opportunities', 'Insights to inform business and career planning'],
  },
];
