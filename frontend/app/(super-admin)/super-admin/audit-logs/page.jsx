"use client";
import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { ShieldCheck, Clock, User, Building2 } from "lucide-react";
import api from "@/service/api";
import { toast } from "sonner";

export default function SuperAdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await api.get("/super-admin/audit-logs");
      setLogs(res.data?.logs || []);
    } catch (err) {
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const columns = [
    {
      key: "createdAt",
      label: "Timestamp",
      render: (r) => (
        <span className="font-mono text-xs text-slate-600">
          {new Date(r.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (r) => (
        <span className="font-bold text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 font-mono">
          {r.action}
        </span>
      ),
    },
    {
      key: "module",
      label: "Module",
      render: (r) => (
        <span className="text-xs font-semibold text-slate-800">
          {r.module}
        </span>
      ),
    },
    {
      key: "user",
      label: "Triggered By",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-xs text-slate-900">{r.userName || "System"}</span>
          <span className="text-[10px] text-slate-500">{r.userRole || "-"}</span>
        </div>
      ),
    },
    {
      key: "company",
      label: "Tenant Company",
      render: (r) => (
        <span className="text-xs text-slate-700 font-medium">
          {r.companyId?.name || "Platform-Level (Global)"}
        </span>
      ),
    },
    {
      key: "ipAddress",
      label: "IP Address",
      render: (r) => (
        <span className="font-mono text-xs text-slate-500">
          {r.ipAddress || "Internal"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-black tracking-tight text-slate-900">
          Global Security & Audit Trail
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Complete compliance logs for logins, role changes, tenant onboarding, and sensitive operations.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={logs}
          loading={loading}
          empty="No audit logs recorded yet."
        />
      </div>
    </div>
  );
}
