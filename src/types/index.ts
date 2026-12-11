export type NavSection =
  | 'dashboard'
  | 'requirements'
  | 'candidates'
  | 'bench'
  | 'vendors'
  | 'clients'
  | 'sharing'
  | 'interviews'
  | 'commercials'
  | 'followups'
  | 'search'
  | 'reports'
  | 'settings';

export const REQUIREMENT_STATUSES = [
  'Open',
  'Active',
  'On Hold',
  'Partially Fulfilled',
  'Closed',
  'Cancelled',
] as const;

export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const SUBMISSION_PIPELINE = [
  'Profile Received',
  'Screening Pending',
  'Screening Completed',
  'Rejected Internally',
  'Submitted to Client',
  'Client Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Feedback Pending',
  'Selected',
  'Rejected',
  'On Hold',
  'Offer Released',
  'Offer Accepted',
  'Offer Declined',
  'Joined',
  'Dropped',
] as const;

export type SubmissionStatus = (typeof SUBMISSION_PIPELINE)[number];

export interface StatusHistoryEntry {
  status: string;
  timestamp: string;
  remarks: string;
  feedback?: string;
  rejectionReason?: string;
  nextFollowUpDate?: string;
  updatedBy: string;
}

export interface NegotiationEntry {
  date: string;
  side: 'Client' | 'Vendor';
  previousRate: string;
  revisedRate: string;
  remarks: string;
  updatedBy: string;
}

export interface Client {
  id: string;
  companyName: string;
  website: string;
  contactPerson: string;
  designation: string;
  email: string;
  phone: string;
  linkedin: string;
  location: string;
  industry: string;
  paymentTerms: string;
  commercialAgreements: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface Requirement {
  id: string;
  clientId: string;
  clientName: string;
  jobTitle: string;
  requiredExperience: string;
  mandatorySkills: string;
  preferredSkills: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'Onsite' | string;
  openings: number;
  clientBudget: string;
  billingRate: string;
  contractDuration: string;
  noticePeriod: string;
  responsibilities: string;
  otherConditions: string;
  status: RequirementStatus | string;
  owner: string;
  dateReceived: string;
  jdFileName: string;
  jdFileUrl: string;
  jdRawText: string;
  createdAt: string;
  updatedAt: string;
}

export interface Vendor {
  id: string;
  vendorType: 'Vendor' | 'Freelancer' | string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp: string;
  website: string;
  linkedin: string;
  location: string;
  technicalExpertise: string;
  skillCategories: string;
  workModesSupported: string;
  paymentTerms: string;
  agreementStatus: 'Signed' | 'In Progress' | 'Pending' | 'MSA Active' | string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementShare {
  id: string;
  requirementId: string;
  vendorId: string;
  vendorName: string;
  dateShared: string;
  expectedResponseDate: string;
  responded: 'Yes' | 'No' | string;
  profilesSharedCount: number;
  notes: string;
  status: 'Shared' | 'Acknowledged' | 'Profiles Received' | 'No Response' | 'Declined' | string;
  updatedAt: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalExperience: string;
  relevantExperience: string;
  skills: string;
  currentCompany: string;
  currentLocation: string;
  education: string;
  noticePeriod: string;
  linkedin: string;
  currentCtc: string;
  expectedCtc: string;
  availabilityStatus: 'Active' | 'Bench' | 'Immediate' | 'Serving Notice' | 'Placed' | string;
  expectedJoiningDate: string;
  resumeFileName: string;
  resumeFileUrl: string;
  resumeRawText: string;
  primarySourceType: 'Vendor' | 'Freelancer' | 'Internal' | 'Direct' | string;
  primaryVendorId: string;
  primaryVendorName: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string;
  candidateId: string;
  candidateName: string;
  requirementId: string;
  requirementTitle: string;
  clientId: string;
  clientName: string;
  sourceType: 'Vendor' | 'Freelancer' | 'Internal' | 'Direct' | string;
  vendorId: string;
  vendorName: string;
  vendorQuote: string;
  status: SubmissionStatus | string;
  aiMatchScore: number;
  matchingSkills: string;
  missingSkills: string;
  experienceGap: string;
  screeningNotes: string;
  submittedToClientDate: string;
  rejectionReason: string;
  nextFollowUpDate: string;
  owner: string;
  statusHistoryJson: string; // JSON.stringify(StatusHistoryEntry[])
  createdAt: string;
  updatedAt: string;
}

export interface Interview {
  id: string;
  submissionId: string;
  candidateId: string;
  candidateName: string;
  requirementId: string;
  clientName: string;
  roundName: string;
  scheduledAt: string;
  mode: 'Video' | 'In-Person' | 'Phone' | string;
  meetingLink: string;
  interviewer: string;
  status: 'Scheduled' | 'Completed' | 'Feedback Pending' | 'Cleared' | 'Rejected' | 'Rescheduled' | 'Cancelled' | string;
  feedback: string;
  rating: string;
  nextFollowUpDate: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Commercial {
  id: string;
  requirementId: string;
  submissionId: string;
  candidateId: string;
  clientId: string;
  vendorId: string;
  currency: string;
  rateUnit: 'Monthly' | 'Hourly' | 'Annual' | string;
  initialClientBudget: number;
  clientBillingRate: number;
  negotiatedClientRate: number;
  finalClientRate: number;
  clientBillingFrequency: string;
  clientPaymentTerms: string;
  contractDuration: string;
  initialVendorQuote: number;
  negotiatedVendorRate: number;
  finalVendorRate: number;
  vendorPaymentTerms: string;
  gstApplicable: 'Yes' | 'No' | string;
  vendorBillingFrequency: string;
  grossSpread: number;
  grossSpreadPct: number;
  status: 'Draft' | 'Negotiating' | 'Approved' | 'Finalized' | string;
  negotiationHistoryJson: string; // JSON.stringify(NegotiationEntry[])
  remarks: string;
  updatedAt: string;
}

export interface BenchResource {
  id: string;
  candidateName: string;
  email: string;
  phone: string;
  vendorId: string;
  vendorName: string;
  skills: string;
  totalExperience: string;
  location: string;
  workMode: string;
  availabilityDate: string;
  expectedRate: string;
  status: 'Available' | 'Partially Booked' | 'Deployed' | string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUp {
  id: string;
  entityType: 'Requirement' | 'Candidate' | 'Submission' | 'Vendor' | 'Client' | 'Interview' | 'Commercial' | string;
  entityId: string;
  entityLabel: string;
  title: string;
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low' | string;
  assignedTo: string;
  status: 'Pending' | 'Completed' | 'Snoozed' | string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  channel: 'System' | 'Call' | 'WhatsApp' | 'Email' | 'Meeting' | 'Note' | string;
  action: string;
  details: string;
  actor: string;
  timestamp: string;
}

export interface DocumentItem {
  id: string;
  entityType: string;
  entityId: string;
  docType: 'JD' | 'Resume' | 'Agreement' | 'Feedback' | 'Other' | string;
  fileName: string;
  mimeType: string;
  driveUrl: string;
  driveFileId: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'BDA Manager' | 'Recruiter' | 'Viewer' | string;
  passwordHash: string;
  status: 'Active' | 'Inactive' | string;
  createdAt: string;
}

export interface AppSettingRow {
  key: string;
  value: string;
  updatedAt: string;
}

export interface AppDatabase {
  Clients: Client[];
  Requirements: Requirement[];
  Vendors: Vendor[];
  RequirementShares: RequirementShare[];
  Candidates: Candidate[];
  Submissions: Submission[];
  Interviews: Interview[];
  Commercials: Commercial[];
  BenchResources: BenchResource[];
  FollowUps: FollowUp[];
  ActivityLogs: ActivityLog[];
  Documents: DocumentItem[];
  Users: User[];
  AppSettings: AppSettingRow[];
}

export type SheetName = keyof AppDatabase;

export interface ConnectionConfig {
  appsScriptUrl: string;
  apiToken: string;
  geminiApiKey: string;
  geminiModel: string;
  autoSync: boolean;
}
