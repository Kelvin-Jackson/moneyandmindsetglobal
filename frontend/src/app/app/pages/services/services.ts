import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-services',
  styleUrl: './services.scss',
  templateUrl: './services.html',
})
export class Services {
  services = [
    { icon:'fas fa-wallet', title:'Personal Finance', description:'We simplify financial concepts to help you make confident decisions.', items:['Budgeting & savings strategies','Managing expenses','Understanding inflation & debt','Building emergency funds','Financial planning for young adults'] },
    { icon:'fas fa-chart-line', title:'Investing Insights', description:'Clear, actionable lessons for beginners & young professionals.', items:['Stocks, bonds, and mutual funds','ETFs and REITs','Long-term wealth building','Investment risks vs returns','How to start investing with little money','Money market funds and treasury instruments'] },
    { icon:'fas fa-lightbulb', title:'Innovation & Future Trends', description:'How innovation shapes wealth, careers, and business opportunities.', items:['Emerging technologies','Digital entrepreneurship','Fintech and digital payments','Global business trends','Disruptive ideas shaping the future of work'] },
    { icon:'fas fa-rocket', title:'Entrepreneurship & Business Growth', description:'Start and scale successful ventures.', items:['Business ideas for students','How to start a small business','Branding & marketing','Business financing','Side hustles and digital income streams'] },
    { icon:'fas fa-graduation-cap', title:'Student Loans & Financial Aid', description:'Understand and navigate educational financing.', items:['HELB loans & repayment strategies','Scholarships and grants','Managing student debt','Budgeting as a student','Funding your education without stress'] },
    { icon:'fas fa-briefcase', title:'Career Development', description:'Build strong, impactful careers.', items:['CV writing & interview tips','Career planning','Skills needed in the modern workplace','Leadership & communication skills','Balance work, money, and personal life'] },
    { icon:'fas fa-brain', title:'Money Mindset & Personal Growth', description:'Build a mindset that supports wealth and success.', items:['Discipline & consistency','Goal setting','Confidence building','Overcoming financial fear','Developing sustainable habits'] },
    { icon:'fas fa-globe', title:'Global Perspectives', description:'Financial and entrepreneurial insights from Africa and emerging markets.', items:['Economic trends','Market opportunities','Cross-border finance insights','Real success stories'] }
  ];
}
