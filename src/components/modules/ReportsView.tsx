import React, { useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  exportMultiSheetWorkbook,
  exportRowsToExcel,
  parseExcelOrCsvFile,
} from '../../services/excelService';
import {
  BenchResource,
  Candidate,
  Client,
  Requirement,
  Vendor,
} from '../../types';

export const ReportsView: React.FC = () => {
  const { db, generateId, bulkUpsertItems, notify } = useApp();
  const [importTarget, setImportTarget] = useState<
    'Vendors' | 'Clients' | 'Requirements' | 'Candidates' | 'BenchResources'
  >('Vendors');

  // Requirement Breakdown
  const reqStats = {
    total: db.Requirements.length,
    active: db.Requirements.filter((r) => ['Open', 'Active', 'Partially Fulfilled'].includes(r.status)).length,
    onHold: db.Requirements.filter((r) => r.status === 'On Hold').length,
    closed: db.Requirements.filter((r) => ['Closed', 'Cancelled'].includes(r.status)).length,
    withoutProfiles: db.Requirements.filter(
      (r) =>
        ['Open', 'Active'].includes(r.status) &&
        !db.Submissions.some((s) => s.requirementId === r.id)
    ).length,
  };

  // Candidate Funnel Breakdown
  const candStats = {
    received: db.Submissions.length,
    screened: db.Submissions.filter((s) => s.status !== 'Profile Received').length,
    submitted: db.Submissions.filter(
      (s) => !['Profile Received', 'Screening Pending', 'Rejected Internally'].includes(s.status)
    ).length,
    shortlisted: db.Submissions.filter((s) =>
      ['Client Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length,
    selected: db.Submissions.filter((s) =>
      ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length,
    joined: db.Submissions.filter((s) => s.status === 'Joined').length,
    rejected: db.Submissions.filter((s) =>
      ['Rejected', 'Rejected Internally', 'Offer Declined', 'Dropped'].includes(s.status)
    ).length,
  };

  // Vendor Report rows
  const vendorReport = db.Vendors.map((v) => {
    const shared = db.RequirementShares.filter((s) => s.vendorId === v.id).length;
    const subs = db.Submissions.filter((s) => s.vendorId === v.id);
    const shortlisted = subs.filter((s) =>
      ['Client Shortlisted', 'Interview Scheduled', 'Interview Completed', 'Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;
    const selected = subs.filter((s) =>
      ['Selected', 'Offer Released', 'Offer Accepted', 'Joined'].includes(s.status)
    ).length;
    const joined = subs.filter((s) => s.status === 'Joined').length;
    return {
      VendorID: v.id,
      VendorName: v.companyName,
      Type: v.vendorType,
      RequirementsShared: shared,
      ProfilesReceived: subs.length,
      Shortlisted: shortlisted,
      Selected: selected,
      Joined: joined,
      ShortlistRatePct: subs.length > 0 ? Math.round((shortlisted / subs.length) * 100) : 0,
    };
  });

  const handleExportMasterWorkbook = () => {
    exportMultiSheetWorkbook(
      {
        Requirements: db.Requirements as unknown as Record<string, unknown>[],
        Candidates: db.Candidates as unknown as Record<string, unknown>[],
        Submissions: db.Submissions as unknown as Record<string, unknown>[],
        Vendors: db.Vendors as unknown as Record<string, unknown>[],
        VendorPerformance: vendorReport,
        Clients: db.Clients as unknown as Record<string, unknown>[],
        Commercials: db.Commercials as unknown as Record<string, unknown>[],
        Interviews: db.Interviews as unknown as Record<string, unknown>[],
        BenchResources: db.BenchResources as unknown as Record<string, unknown>[],
      },
      `Avisoft_BDA_Master_Report_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    notify('success', 'Master multi-sheet Excel workbook exported.');
  };

  const handleDownloadTemplate = () => {
    const templates: Record<string, Record<string, unknown>[]> = {
      Vendors: [
        {
          vendorType: 'Vendor',
          companyName: 'Sample Tech Partners',
          contactPerson: 'Amit Verma',
          email: 'amit@sampletech.com',
          phone: '+91-98111-22334',
          whatsapp: '+91-98111-22334',
          location: 'Bengaluru',
          technicalExpertise: 'Java, Spring Boot, React, AWS',
          skillCategories: 'Fullstack, Cloud',
          paymentTerms: 'Net 30 Days',
          agreementStatus: 'Signed',
          remarks: 'Imported via Excel',
        },
      ],
      Clients: [
        {
          companyName: 'Sample Client Corp',
          contactPerson: 'Nidhi Kapoor',
          designation: 'Talent Lead',
          email: 'nidhi@sampleclient.com',
          phone: '+91-98222-33445',
          location: 'Pune',
          industry: 'SaaS',
          paymentTerms: 'Net 30 Days',
          remarks: '',
        },
      ],
      Requirements: [
        {
          clientName: 'Sample Client Corp',
          jobTitle: 'Senior React Developer',
          requiredExperience: '5-7 Years',
          mandatorySkills: 'React, TypeScript, Next.js',
          preferredSkills: 'AWS, GraphQL',
          location: 'Remote',
          workMode: 'Remote',
          openings: 2,
          clientBudget: '180000',
          contractDuration: '12 Months',
          noticePeriod: '15 Days',
          status: 'Open',
        },
      ],
      Candidates: [
        {
          name: 'Sample Candidate',
          email: 'candidate@example.com',
          phone: '+91-99000-11223',
          totalExperience: '6 Years',
          skills: 'React, TypeScript, Node.js',
          currentCompany: 'TechCorp',
          currentLocation: 'Hyderabad',
          noticePeriod: '15 Days',
          currentCtc: '18 LPA',
          expectedCtc: '22 LPA',
          availabilityStatus: 'Active',
        },
      ],
      BenchResources: [
        {
          candidateName: 'Bench Engineer',
          email: 'bench@vendor.com',
          phone: '+91-98765-43210',
          vendorName: 'Sample Tech Partners',
          skills: 'Java, Microservices, Kafka',
          totalExperience: '5 Years',
          location: 'Bengaluru',
          expectedRate: '140000 / mo',
          status: 'Available',
        },
      ],
    };

    exportRowsToExcel(
      templates[importTarget],
      `Avisoft_Import_Template_${importTarget}.xlsx`,
      importTarget
    );
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelOrCsvFile(file);
      if (rows.length === 0) {
        notify('error', 'No rows found in uploaded spreadsheet.');
        return;
      }
      const now = new Date().toISOString();

      if (importTarget === 'Vendors') {
        let base = parseInt(generateId('VND', db.Vendors).split('-')[1], 10) - 1;
        const records: Vendor[] = rows.map((r) => {
          base += 1;
          return {
            id: r.id || `VND-${String(base).padStart(3, '0')}`,
            vendorType: r.vendorType || 'Vendor',
            companyName: r.companyName || r.Company || 'Unnamed Vendor',
            contactPerson: r.contactPerson || r.Contact || '',
            email: r.email || '',
            phone: r.phone || '',
            whatsapp: r.whatsapp || r.phone || '',
            website: r.website || '',
            linkedin: r.linkedin || '',
            location: r.location || '',
            technicalExpertise: r.technicalExpertise || r.skills || '',
            skillCategories: r.skillCategories || '',
            workModesSupported: r.workModesSupported || 'Hybrid, Remote',
            paymentTerms: r.paymentTerms || 'Net 30 Days',
            agreementStatus: r.agreementStatus || 'Signed',
            remarks: r.remarks || 'Imported via Excel',
            createdAt: now,
            updatedAt: now,
          };
        });
        await bulkUpsertItems('Vendors', records);
        notify('success', `Imported ${records.length} Vendors.`);
      } else if (importTarget === 'Clients') {
        let base = parseInt(generateId('CLI', db.Clients).split('-')[1], 10) - 1;
        const records: Client[] = rows.map((r) => {
          base += 1;
          return {
            id: r.id || `CLI-${String(base).padStart(3, '0')}`,
            companyName: r.companyName || 'Unnamed Client',
            website: r.website || '',
            contactPerson: r.contactPerson || '',
            designation: r.designation || '',
            email: r.email || '',
            phone: r.phone || '',
            linkedin: r.linkedin || '',
            location: r.location || '',
            industry: r.industry || '',
            paymentTerms: r.paymentTerms || 'Net 30 Days',
            commercialAgreements: r.commercialAgreements || '',
            remarks: r.remarks || 'Imported via Excel',
            createdAt: now,
            updatedAt: now,
          };
        });
        await bulkUpsertItems('Clients', records);
        notify('success', `Imported ${records.length} Clients.`);
      } else if (importTarget === 'Requirements') {
        let base = parseInt(generateId('REQ', db.Requirements).split('-')[1], 10) - 1;
        const records: Requirement[] = rows.map((r) => {
          base += 1;
          return {
            id: r.id || `REQ-${String(base).padStart(3, '0')}`,
            clientId: r.clientId || '',
            clientName: r.clientName || '',
            jobTitle: r.jobTitle || 'Untitled Role',
            requiredExperience: r.requiredExperience || '',
            mandatorySkills: r.mandatorySkills || '',
            preferredSkills: r.preferredSkills || '',
            location: r.location || '',
            workMode: r.workMode || 'Hybrid',
            openings: Number(r.openings) || 1,
            clientBudget: r.clientBudget || '',
            billingRate: r.billingRate || r.clientBudget || '',
            contractDuration: r.contractDuration || '',
            noticePeriod: r.noticePeriod || '',
            responsibilities: r.responsibilities || '',
            otherConditions: r.otherConditions || '',
            status: r.status || 'Open',
            owner: r.owner || 'Imported',
            dateReceived: r.dateReceived || now.slice(0, 10),
            jdFileName: '',
            jdFileUrl: '',
            jdRawText: '',
            createdAt: now,
            updatedAt: now,
          };
        });
        await bulkUpsertItems('Requirements', records);
        notify('success', `Imported ${records.length} Requirements.`);
      } else if (importTarget === 'Candidates') {
        let base = parseInt(generateId('CAN', db.Candidates).split('-')[1], 10) - 1;
        const records: Candidate[] = rows.map((r) => {
          base += 1;
          return {
            id: r.id || `CAN-${String(base).padStart(3, '0')}`,
            name: r.name || 'Unnamed Candidate',
            email: r.email || '',
            phone: r.phone || '',
            totalExperience: r.totalExperience || '',
            relevantExperience: r.relevantExperience || r.totalExperience || '',
            skills: r.skills || '',
            currentCompany: r.currentCompany || '',
            currentLocation: r.currentLocation || '',
            education: r.education || '',
            noticePeriod: r.noticePeriod || '',
            linkedin: r.linkedin || '',
            currentCtc: r.currentCtc || '',
            expectedCtc: r.expectedCtc || '',
            availabilityStatus: r.availabilityStatus || 'Active',
            expectedJoiningDate: r.expectedJoiningDate || '',
            resumeFileName: '',
            resumeFileUrl: '',
            resumeRawText: '',
            primarySourceType: r.primarySourceType || 'Vendor',
            primaryVendorId: '',
            primaryVendorName: r.primaryVendorName || 'Excel Import',
            remarks: r.remarks || '',
            createdAt: now,
            updatedAt: now,
          };
        });
        await bulkUpsertItems('Candidates', records);
        notify('success', `Imported ${records.length} Candidates.`);
      } else if (importTarget === 'BenchResources') {
        let base = parseInt(generateId('BNC', db.BenchResources).split('-')[1], 10) - 1;
        const records: BenchResource[] = rows.map((r) => {
          base += 1;
          return {
            id: r.id || `BNC-${String(base).padStart(3, '0')}`,
            candidateName: r.candidateName || 'Bench Resource',
            email: r.email || '',
            phone: r.phone || '',
            vendorId: '',
            vendorName: r.vendorName || '',
            skills: r.skills || '',
            totalExperience: r.totalExperience || '',
            location: r.location || '',
            workMode: r.workMode || 'Hybrid',
            availabilityDate: r.availabilityDate || now.slice(0, 10),
            expectedRate: r.expectedRate || '',
            status: r.status || 'Available',
            remarks: r.remarks || '',
            createdAt: now,
            updatedAt: now,
          };
        });
        await bulkUpsertItems('BenchResources', records);
        notify('success', `Imported ${records.length} Bench Resources.`);
      }
    } catch (err) {
      notify('error', `Import failed: ${(err as Error).message}`);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reports, Analytics & Excel Import/Export</h2>
          <p className="text-xs text-slate-500">
            Requirement health, candidate conversion funnel, vendor scorecard, commercial margins & bulk Excel tools
          </p>
        </div>
        <button
          onClick={handleExportMasterWorkbook}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs"
        >
          <Download className="w-4 h-4" />
          Export Full Master Workbook (.xlsx)
        </button>
      </div>

      {/* Excel Bulk Import Panel */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          Import Existing Excel / CSV Trackers into Platform
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            value={importTarget}
            onChange={(e) => setImportTarget(e.target.value as typeof importTarget)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
          >
            <option value="Vendors">Vendors & Freelancers</option>
            <option value="Clients">Clients</option>
            <option value="Requirements">Requirements</option>
            <option value="Candidates">Candidates</option>
            <option value="BenchResources">Bench Resources</option>
          </select>
          <button
            onClick={handleDownloadTemplate}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 font-medium"
          >
            Download Sample Template
          </button>
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700">
            <Upload className="w-4 h-4" />
            Upload .XLSX / .CSV to Import
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleBulkImport}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Requirement & Candidate Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              Requirement Report
            </h3>
            <button
              onClick={() =>
                exportRowsToExcel(
                  db.Requirements as unknown as Record<string, unknown>[],
                  'Requirement_Report.xlsx'
                )
              }
              className="text-indigo-600 hover:underline font-medium"
            >
              Export
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50">
              <span className="text-slate-500">Total Requirements</span>
              <p className="text-xl font-bold text-slate-900">{reqStats.total}</p>
            </div>
            <div className="p-3 rounded-lg bg-indigo-50">
              <span className="text-indigo-700">Active / Open</span>
              <p className="text-xl font-bold text-indigo-900">{reqStats.active}</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50">
              <span className="text-amber-700">On Hold</span>
              <p className="text-xl font-bold text-amber-900">{reqStats.onHold}</p>
            </div>
            <div className="p-3 rounded-lg bg-rose-50">
              <span className="text-rose-700">Without Profiles</span>
              <p className="text-xl font-bold text-rose-900">{reqStats.withoutProfiles}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Candidate Pipeline Report</h3>
            <button
              onClick={() =>
                exportRowsToExcel(
                  db.Submissions as unknown as Record<string, unknown>[],
                  'Candidate_Pipeline_Report.xlsx'
                )
              }
              className="text-indigo-600 hover:underline font-medium"
            >
              Export
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-slate-50">
              <span className="text-slate-500">Received</span>
              <p className="text-lg font-bold">{candStats.received}</p>
            </div>
            <div className="p-3 rounded-lg bg-indigo-50">
              <span className="text-indigo-700">Submitted</span>
              <p className="text-lg font-bold text-indigo-900">{candStats.submitted}</p>
            </div>
            <div className="p-3 rounded-lg bg-sky-50">
              <span className="text-sky-700">Shortlisted</span>
              <p className="text-lg font-bold text-sky-900">{candStats.shortlisted}</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50">
              <span className="text-emerald-700">Selected</span>
              <p className="text-lg font-bold text-emerald-900">{candStats.selected}</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-100">
              <span className="text-emerald-800">Joined</span>
              <p className="text-lg font-bold text-emerald-950">{candStats.joined}</p>
            </div>
            <div className="p-3 rounded-lg bg-rose-50">
              <span className="text-rose-700">Rejected / Dropped</span>
              <p className="text-lg font-bold text-rose-900">{candStats.rejected}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Vendor Performance Report Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-800 uppercase tracking-wide">
            Vendor Performance Scorecard
          </h3>
          <button
            onClick={() => exportRowsToExcel(vendorReport, 'Vendor_Performance_Report.xlsx')}
            className="text-xs text-indigo-600 hover:underline font-medium"
          >
            Export Vendor Report
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 text-left border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4">Vendor</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Req Shared</th>
                <th className="py-2.5 px-4">Profiles</th>
                <th className="py-2.5 px-4">Shortlisted</th>
                <th className="py-2.5 px-4">Selected</th>
                <th className="py-2.5 px-4">Joined</th>
                <th className="py-2.5 px-4">Shortlist %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendorReport.map((v) => (
                <tr key={v.VendorID}>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{v.VendorName}</td>
                  <td className="py-2.5 px-4 text-slate-500">{v.Type}</td>
                  <td className="py-2.5 px-4">{v.RequirementsShared}</td>
                  <td className="py-2.5 px-4">{v.ProfilesReceived}</td>
                  <td className="py-2.5 px-4 text-indigo-700 font-medium">{v.Shortlisted}</td>
                  <td className="py-2.5 px-4 text-emerald-700 font-medium">{v.Selected}</td>
                  <td className="py-2.5 px-4 font-bold text-emerald-800">{v.Joined}</td>
                  <td className="py-2.5 px-4 font-semibold">{v.ShortlistRatePct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
