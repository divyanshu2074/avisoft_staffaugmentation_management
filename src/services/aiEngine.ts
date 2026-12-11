import {
  BenchResource,
  Candidate,
  Requirement,
  Submission,
  Vendor,
} from '../types';

export interface ParsedJD {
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
  usedGemini: boolean;
}

export interface ParsedResume {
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
  usedGemini: boolean;
}

export interface MatchAnalysis {
  score: number;
  matchingSkills: string[];
  missingSkills: string[];
  experienceGap: string;
  summary: string;
  usedGemini: boolean;
}

export interface DuplicateMatch {
  candidate: Candidate;
  reason: string;
  confidence: 'Exact' | 'High' | 'Possible';
  priorSubmissions: Submission[];
}

export interface VendorRecommendation {
  vendor: Vendor;
  score: number;
  matchedSkills: string[];
  totalShared: number;
  profilesReceived: number;
  shortlistedCount: number;
  selectedCount: number;
  conversionRate: number;
  reason: string;
}

const TECH_SKILLS = [
  'Java', 'Spring Boot', 'Microservices', 'Hibernate', 'Python', 'Django', 'FastAPI', 'Flask',
  'JavaScript', 'TypeScript', 'React', 'Angular', 'Vue.js', 'Next.js', 'Node.js', 'Express',
  'NestJS', '.NET', 'C#', 'ASP.NET Core', 'Go', 'Golang', 'Rust', 'PHP', 'Laravel', 'Ruby', 'Rails',
  'SQL', 'PostgreSQL', 'MySQL', 'Oracle', 'SQL Server', 'MongoDB', 'Redis', 'Elasticsearch', 'Cassandra',
  'DynamoDB', 'Snowflake', 'BigQuery', 'Databricks', 'Spark', 'PySpark', 'Kafka', 'Airflow', 'dbt',
  'AWS', 'Azure', 'GCP', 'Google Cloud', 'Kubernetes', 'Docker', 'Terraform', 'Ansible', 'Jenkins',
  'CI/CD', 'GitHub Actions', 'GitLab CI', 'Linux', 'DevOps', 'SRE', 'Prometheus', 'Grafana',
  'React Native', 'Flutter', 'Swift', 'iOS', 'Kotlin', 'Android', 'GraphQL', 'REST API', 'gRPC',
  'SAP', 'SAP ABAP', 'SAP S/4HANA', 'Salesforce', 'ServiceNow', 'Workday', 'Power BI', 'Tableau',
  'Machine Learning', 'Deep Learning', 'NLP', 'LLM', 'Generative AI', 'LangChain', 'PyTorch', 'TensorFlow',
  'QA', 'Selenium', 'Playwright', 'Cypress', 'Appium', 'JMeter', 'Manual Testing', 'Automation Testing',
  'HTML', 'CSS', 'Tailwind CSS', 'Figma', 'UI/UX', 'Scrum', 'Agile', 'JIRA', 'SharePoint', 'Cybersecurity',
];

const CITIES = [
  'Bengaluru', 'Bangalore', 'Hyderabad', 'Pune', 'Mumbai', 'Navi Mumbai', 'Chennai', 'Delhi',
  'New Delhi', 'Noida', 'Gurugram', 'Gurgaon', 'NCR', 'Kolkata', 'Ahmedabad', 'Chandigarh',
  'Mohali', 'Jaipur', 'Indore', 'Kochi', 'Remote', 'Pan India', 'USA', 'UK', 'Dubai', 'Singapore',
];

export function normalizeSkills(input: string): string[] {
  return input
    .split(/[,;|/\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 45);
}

export function extractKnownSkills(text: string): string[] {
  const found: string[] = [];
  for (const skill of TECH_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i');
    if (regex.test(text)) {
      found.push(skill);
    }
  }
  return Array.from(new Set(found));
}

async function callGeminiJson<T>(
  apiKey: string,
  model: string,
  prompt: string
): Promise<T | null> {
  if (!apiKey || !apiKey.trim()) return null;
  const cleanModel = model?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) return null;
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

export async function parseJDWithAI(
  text: string,
  geminiApiKey?: string,
  geminiModel = 'gemini-2.5-flash'
): Promise<ParsedJD> {
  if (geminiApiKey?.trim()) {
    try {
      const prompt = `Extract structured recruitment requirement fields from this Job Description. Return strictly valid JSON with keys:
clientName, jobTitle, requiredExperience, mandatorySkills (comma-separated string), preferredSkills (comma-separated string), location, workMode (one of Remote, Hybrid, Onsite), openings (number), clientBudget, billingRate, contractDuration, noticePeriod, responsibilities, otherConditions.
If a field is missing, return "" (or 1 for openings, "Hybrid" for workMode).

JD TEXT:
${text.slice(0, 12000)}`;

      const aiRes = await callGeminiJson<Partial<ParsedJD>>(geminiApiKey, geminiModel, prompt);
      if (aiRes) {
        return {
          clientName: aiRes.clientName || '',
          jobTitle: aiRes.jobTitle || '',
          requiredExperience: aiRes.requiredExperience || '',
          mandatorySkills: aiRes.mandatorySkills || '',
          preferredSkills: aiRes.preferredSkills || '',
          location: aiRes.location || '',
          workMode: aiRes.workMode || 'Hybrid',
          openings: Number(aiRes.openings) || 1,
          clientBudget: aiRes.clientBudget || '',
          billingRate: aiRes.billingRate || '',
          contractDuration: aiRes.contractDuration || '',
          noticePeriod: aiRes.noticePeriod || '',
          responsibilities: aiRes.responsibilities || '',
          otherConditions: aiRes.otherConditions || '',
          usedGemini: true,
        };
      }
    } catch {
      // Fallback to deterministic parser below
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const grab = (patterns: RegExp[]) => {
    for (const p of patterns) {
      const m = text.match(p);
      if (m?.[1]) return m[1].trim();
    }
    return '';
  };

  const clientName = grab([
    /(?:client|company|organization|account)\s*[:\-]\s*([^\n]+)/i,
  ]);
  const jobTitle =
    grab([/(?:job\s*title|role|position|designation|profile)\s*[:\-]\s*([^\n]+)/i]) ||
    (lines[0] && lines[0].length < 85 ? lines[0] : '');

  const requiredExperience = grab([
    /(?:experience|exp\.?)\s*[:\-]\s*([^\n]+)/i,
    /(\d+\s*(?:\+|to|-)\s*\d*\s*(?:years?|yrs?))/i,
  ]);

  const detectedSkills = extractKnownSkills(text);
  const mandatoryLine = grab([/(?:mandatory|must\s*have|primary|core)\s*skills?\s*[:\-]\s*([^\n]+)/i]);
  const preferredLine = grab([/(?:preferred|good\s*to\s*have|nice\s*to\s*have|secondary)\s*skills?\s*[:\-]\s*([^\n]+)/i]);

  const mandatorySkills =
    mandatoryLine || detectedSkills.slice(0, Math.ceil(detectedSkills.length * 0.7)).join(', ');
  const preferredSkills =
    preferredLine || detectedSkills.slice(Math.ceil(detectedSkills.length * 0.7)).join(', ');

  let location = grab([/(?:location|city|work\s*location)\s*[:\-]\s*([^\n]+)/i]);
  if (!location) {
    const matchedCities = CITIES.filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(text));
    location = matchedCities.slice(0, 3).join(', ');
  }

  let workMode: 'Remote' | 'Hybrid' | 'Onsite' = 'Hybrid';
  if (/\b(wfh|work\s*from\s*home|100%\s*remote|fully\s*remote|remote)\b/i.test(text)) {
    workMode = 'Remote';
  } else if (/\b(onsite|on-site|work\s*from\s*office|wfo)\b/i.test(text)) {
    workMode = 'Onsite';
  } else if (/\bhybrid\b/i.test(text)) {
    workMode = 'Hybrid';
  }

  const openingsStr = grab([/(?:openings|positions|headcount|vacancies|no\.?\s*of\s*positions)\s*[:\-]\s*(\d+)/i]);
  const budget = grab([/(?:budget|rate|ctc|billing\s*rate|max\s*rate)\s*[:\-]\s*([^\n]+)/i]);
  const duration = grab([/(?:duration|contract\s*duration|tenure)\s*[:\-]\s*([^\n]+)/i]);
  const noticePeriod = grab([/(?:notice\s*period|joining|availability)\s*[:\-]\s*([^\n]+)/i]);

  const respIdx = lines.findIndex((l) => /responsibilities|key\s*deliverables|job\s*description/i.test(l));
  const responsibilities =
    respIdx >= 0 ? lines.slice(respIdx + 1, respIdx + 8).join('\n') : lines.slice(1, 7).join('\n');

  const otherConditions = grab([/(?:shift|interview\s*process|mode\s*of\s*interview|other\s*conditions)\s*[:\-]\s*([^\n]+)/i]);

  return {
    clientName,
    jobTitle,
    requiredExperience,
    mandatorySkills,
    preferredSkills,
    location,
    workMode,
    openings: Number(openingsStr) || 1,
    clientBudget: budget,
    billingRate: budget,
    contractDuration: duration,
    noticePeriod,
    responsibilities,
    otherConditions,
    usedGemini: false,
  };
}

export async function parseResumeWithAI(
  text: string,
  geminiApiKey?: string,
  geminiModel = 'gemini-2.5-flash'
): Promise<ParsedResume> {
  if (geminiApiKey?.trim()) {
    try {
      const prompt = `Extract structured candidate details from this resume text. Return strictly valid JSON with keys:
name, email, phone, totalExperience, relevantExperience, skills (comma-separated string), currentCompany, currentLocation, education, noticePeriod, linkedin.
If any field is unavailable, return "".

RESUME TEXT:
${text.slice(0, 12000)}`;

      const aiRes = await callGeminiJson<Partial<ParsedResume>>(geminiApiKey, geminiModel, prompt);
      if (aiRes) {
        return {
          name: aiRes.name || '',
          email: aiRes.email || '',
          phone: aiRes.phone || '',
          totalExperience: aiRes.totalExperience || '',
          relevantExperience: aiRes.relevantExperience || '',
          skills: aiRes.skills || '',
          currentCompany: aiRes.currentCompany || '',
          currentLocation: aiRes.currentLocation || '',
          education: aiRes.education || '',
          noticePeriod: aiRes.noticePeriod || '',
          linkedin: aiRes.linkedin || '',
          usedGemini: true,
        };
      }
    } catch {
      // Fallback to deterministic parser
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const email = (text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/) || [''])[0];
  const phone = (text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/) || [''])[0].trim();
  const linkedin = (text.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9\-_%]+/i) || [''])[0];

  const expMatch = text.match(/(\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?))\s*(?:of)?\s*(?:total|overall|it|relevant)?\s*(?:experience|exp)?/i);
  const totalExperience = expMatch ? expMatch[1].trim() : '';

  const nameMatch = text.match(/(?:name)\s*[:\-]\s*([^\n]+)/i);
  let name = nameMatch?.[1]?.trim() || '';
  if (!name && lines.length > 0) {
    const candidateHeader = lines.slice(0, 4).find(
      (l) =>
        l.length >= 3 &&
        l.length <= 45 &&
        !l.includes('@') &&
        !/resume|curriculum|vitae|profile|summary|phone|mobile/i.test(l) &&
        !/\d{5}/.test(l)
    );
    name = candidateHeader || '';
  }

  const companyMatch = text.match(/(?:current\s*(?:company|employer|organization)|working\s*at|employed\s*at)\s*[:\-]?\s*([^\n,|]+)/i);
  const currentCompany = companyMatch?.[1]?.trim() || '';

  const locationMatch = text.match(/(?:current\s*location|location|city|address)\s*[:\-]\s*([^\n]+)/i);
  let currentLocation = locationMatch?.[1]?.trim() || '';
  if (!currentLocation) {
    const city = CITIES.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(text));
    currentLocation = city || '';
  }

  const eduMatch = text.match(/\b(B\.?Tech|M\.?Tech|B\.?E\.?|M\.?E\.?|MCA|BCA|MBA|B\.?Sc|M\.?Sc|Bachelor[^,\n]*|Master[^,\n]*|Ph\.?D)\b/i);
  const noticeMatch = text.match(/(?:notice\s*period)\s*[:\-]\s*([^\n]+)/i);
  const skills = extractKnownSkills(text).join(', ');

  return {
    name,
    email,
    phone,
    totalExperience,
    relevantExperience: totalExperience,
    skills,
    currentCompany,
    currentLocation,
    education: eduMatch ? eduMatch[0].trim() : '',
    noticePeriod: noticeMatch?.[1]?.trim() || '',
    linkedin,
    usedGemini: false,
  };
}

function parseYearsNumber(str: string): number | null {
  const m = str.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

export async function computeJDMatch(
  requirement: Requirement,
  candidateSkillsText: string,
  candidateExpText: string,
  resumeRawText = '',
  geminiApiKey?: string,
  geminiModel = 'gemini-2.5-flash'
): Promise<MatchAnalysis> {
  const mandatory = normalizeSkills(requirement.mandatorySkills);
  const preferred = normalizeSkills(requirement.preferredSkills);
  const allReqSkills = Array.from(new Set([...mandatory, ...preferred]));

  const candCombined = `${candidateSkillsText} ${resumeRawText}`.toLowerCase();
  const candSkillList = normalizeSkills(candidateSkillsText).map((s) => s.toLowerCase());

  if (geminiApiKey?.trim() && resumeRawText.trim().length > 40) {
    try {
      const prompt = `Compare this candidate resume against the job requirement. Return strictly valid JSON with keys:
score (integer 0-100), matchingSkills (array of strings), missingSkills (array of strings), experienceGap (short string), summary (1-2 sentence screening insight).

REQUIREMENT:
Title: ${requirement.jobTitle}
Experience: ${requirement.requiredExperience}
Mandatory Skills: ${requirement.mandatorySkills}
Preferred Skills: ${requirement.preferredSkills}
Responsibilities: ${requirement.responsibilities}

CANDIDATE:
Skills: ${candidateSkillsText}
Experience: ${candidateExpText}
Resume Excerpt: ${resumeRawText.slice(0, 6000)}`;

      const aiRes = await callGeminiJson<{
        score: number;
        matchingSkills: string[];
        missingSkills: string[];
        experienceGap: string;
        summary: string;
      }>(geminiApiKey, geminiModel, prompt);

      if (aiRes && typeof aiRes.score === 'number') {
        return {
          score: Math.max(0, Math.min(100, Math.round(aiRes.score))),
          matchingSkills: aiRes.matchingSkills || [],
          missingSkills: aiRes.missingSkills || [],
          experienceGap: aiRes.experienceGap || 'Aligned',
          summary: aiRes.summary || '',
          usedGemini: true,
        };
      }
    } catch {
      // Fallback to deterministic scoring
    }
  }

  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of allReqSkills) {
    const low = skill.toLowerCase();
    const matched =
      candSkillList.some((cs) => cs.includes(low) || low.includes(cs)) ||
      candCombined.includes(low);
    if (matched) {
      matchingSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const mandatoryMatchedCount = mandatory.filter((m) => matchingSkills.includes(m)).length;
  const preferredMatchedCount = preferred.filter((p) => matchingSkills.includes(p)).length;

  const mandatoryRatio = mandatory.length > 0 ? mandatoryMatchedCount / mandatory.length : 0.7;
  const preferredRatio = preferred.length > 0 ? preferredMatchedCount / preferred.length : 0.6;

  const reqYears = parseYearsNumber(requirement.requiredExperience);
  const candYears = parseYearsNumber(candidateExpText);

  let expScore = 20;
  let experienceGap = 'Experience aligned';
  if (reqYears !== null && candYears !== null) {
    if (candYears >= reqYears) {
      expScore = 25;
      experienceGap = `Meets requirement (${candYears} yrs vs ${reqYears} yrs required)`;
    } else {
      const diff = Number((reqYears - candYears).toFixed(1));
      expScore = Math.max(5, Math.round((candYears / reqYears) * 25));
      experienceGap = `${diff} yrs short (${candYears} yrs vs ${reqYears} yrs required)`;
    }
  } else if (reqYears !== null && candYears === null) {
    expScore = 12;
    experienceGap = 'Candidate years not specified';
  }

  const score = Math.min(
    100,
    Math.round(mandatoryRatio * 55 + preferredRatio * 20 + expScore)
  );

  const summary =
    allReqSkills.length === 0
      ? 'Requirement has no explicit skill tags; scored based on experience.'
      : `Matched ${matchingSkills.length}/${allReqSkills.length} required skills. ${experienceGap}.`;

  return {
    score,
    matchingSkills,
    missingSkills,
    experienceGap,
    summary,
    usedGemini: false,
  };
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function detectDuplicateCandidates(
  input: {
    name?: string;
    email?: string;
    phone?: string;
    linkedin?: string;
  },
  existingCandidates: Candidate[],
  existingSubmissions: Submission[]
): DuplicateMatch[] {
  const cleanEmail = (input.email || '').trim().toLowerCase();
  const cleanPhone = normalizePhoneDigits(input.phone || '');
  const cleanLinkedin = (input.linkedin || '').trim().toLowerCase().replace(/\/+$/, '');
  const cleanName = (input.name || '').trim().toLowerCase();

  const matches: DuplicateMatch[] = [];

  for (const cand of existingCandidates) {
    const reasons: string[] = [];
    let confidence: 'Exact' | 'High' | 'Possible' = 'Possible';

    if (cleanEmail && cand.email.trim().toLowerCase() === cleanEmail) {
      reasons.push(`Matching Email (${cand.email})`);
      confidence = 'Exact';
    }
    const candPhone = normalizePhoneDigits(cand.phone || '');
    if (cleanPhone.length >= 8 && candPhone === cleanPhone) {
      reasons.push(`Matching Phone (${cand.phone})`);
      confidence = 'Exact';
    }
    const candLinkedin = (cand.linkedin || '').trim().toLowerCase().replace(/\/+$/, '');
    if (cleanLinkedin && candLinkedin && candLinkedin === cleanLinkedin) {
      reasons.push('Matching LinkedIn URL');
      confidence = 'Exact';
    }
    if (
      reasons.length === 0 &&
      cleanName.length >= 4 &&
      cand.name.trim().toLowerCase() === cleanName
    ) {
      reasons.push(`Identical Name (${cand.name})`);
      confidence = 'High';
    }

    if (reasons.length > 0) {
      const priorSubmissions = existingSubmissions.filter(
        (s) => s.candidateId === cand.id
      );
      matches.push({
        candidate: cand,
        reason: reasons.join(' + '),
        confidence,
        priorSubmissions,
      });
    }
  }

  return matches;
}

export function recommendVendorsForRequirement(
  requirement: Requirement,
  vendors: Vendor[],
  submissions: Submission[]
): VendorRecommendation[] {
  const reqSkills = normalizeSkills(
    `${requirement.mandatorySkills},${requirement.preferredSkills},${requirement.jobTitle}`
  ).map((s) => s.toLowerCase());

  const results: VendorRecommendation[] = vendors.map((v) => {
    const vendorText = `${v.technicalExpertise} ${v.skillCategories} ${v.remarks}`.toLowerCase();
    const matchedSkills = reqSkills.filter((s) => vendorText.includes(s));

    const vendorSubs = submissions.filter((s) => s.vendorId === v.id);
    const profilesReceived = vendorSubs.length;
    const shortlistedCount = vendorSubs.filter((s) =>
      ['Client Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;
    const selectedCount = vendorSubs.filter((s) =>
      ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;

    const conversionRate =
      profilesReceived > 0 ? Math.round((shortlistedCount / profilesReceived) * 100) : 0;

    const skillScore =
      reqSkills.length > 0 ? (matchedSkills.length / reqSkills.length) * 65 : 25;
    const perfScore = Math.min(35, conversionRate * 0.25 + selectedCount * 5 + (profilesReceived > 0 ? 5 : 0));
    const score = Math.min(100, Math.round(skillScore + perfScore));

    const reason =
      matchedSkills.length > 0
        ? `Strong match on ${matchedSkills.slice(0, 4).join(', ')} (${conversionRate}% shortlist rate)`
        : `Historical vendor (${profilesReceived} profiles shared, ${selectedCount} selections)`;

    return {
      vendor: v,
      score,
      matchedSkills,
      totalShared: 0,
      profilesReceived,
      shortlistedCount,
      selectedCount,
      conversionRate,
      reason,
    };
  });

  return results.sort((a, b) => b.score - a.score);
}

export function matchBenchResourcesForRequirement(
  requirement: Requirement,
  bench: BenchResource[]
): Array<{ resource: BenchResource; score: number; matchedSkills: string[] }> {
  const reqSkills = normalizeSkills(
    `${requirement.mandatorySkills},${requirement.preferredSkills}`
  );
  return bench
    .filter((b) => b.status !== 'Deployed')
    .map((b) => {
      const bText = b.skills.toLowerCase();
      const matchedSkills = reqSkills.filter((s) => bText.includes(s.toLowerCase()));
      const score =
        reqSkills.length > 0
          ? Math.min(100, Math.round((matchedSkills.length / reqSkills.length) * 100))
          : 50;
      return { resource: b, score, matchedSkills };
    })
    .sort((a, b) => b.score - a.score);
}
