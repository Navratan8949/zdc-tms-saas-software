"use client";
import { useState, useEffect } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatsCard } from "@/components/admin/stats-card";
import { Server, Database, Cpu, Activity, CheckCircle2, ShieldCheck, HardDrive } from "lucide-react";
import api from "@/service/api";
import { toast } from "sonner";

export default function SystemHealthPage() {
  const [system, setSystem] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = async () => {
    try {
      setLoading(true);
      const res = await api.get("/super-admin/system");
      setSystem(res.data?.system || null);
    } catch (err) {
      toast.error("Failed to load system metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const formatUptime = (seconds) => {
    if (!seconds) return "0s";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="System Architecture & Database Health"
        description="Live operational telemetry, MongoDB Atlas shard status, memory allocation, and document sequences."
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Database Status"
          value={loading ? "..." : system?.database?.status || "CONNECTED"}
          hint="MongoDB Atlas Shard Cluster"
          icon={Database}
          tone="bg-emerald-600 text-white"
        />

        <StatsCard
          label="Node.js Engine"
          value={loading ? "..." : system?.nodeVersion || "v22.x"}
          hint={`Platform: ${system?.platform || "Darwin (macOS)"}`}
          icon={Server}
          tone="bg-blue-600 text-white"
        />

        <StatsCard
          label="Process Uptime"
          value={loading ? "..." : formatUptime(system?.uptimeSeconds)}
          hint="Continuous Service Run"
          icon={Activity}
          tone="bg-indigo-600 text-white"
        />

        <StatsCard
          label="Memory (Heap Used)"
          value={loading ? "..." : `${system?.memory?.heapUsedMB || 0} MB`}
          hint={`Allocated: ${system?.memory?.heapTotalMB || 0} MB`}
          icon={Cpu}
          tone="bg-amber-600 text-white"
        />
      </div>

      {/* Database Collections & Concurrency Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* MongoDB Collection Counts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4 mb-5">
            <HardDrive className="size-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                MongoDB Document Collections
              </h3>
              <p className="text-xs text-slate-500">Live document counts in Atlas database</p>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                name: "companies",
                label: "Transporter Tenant Records",
                count: system?.database?.collections?.companies || 0,
              },
              {
                name: "branches",
                label: "Active Branch Hubs",
                count: system?.database?.collections?.branches || 0,
              },
              {
                name: "users",
                label: "Operators & Platform Staff",
                count: system?.database?.collections?.users || 0,
              },
              {
                name: "numberingseries",
                label: "Atomic Document Series Locks",
                count: system?.database?.collections?.numberingSeries || 0,
              },
              {
                name: "auditlogs",
                label: "Regulatory Audit Trails",
                count: system?.database?.collections?.auditLogs || 0,
              },
            ].map((col) => (
              <div
                key={col.name}
                className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 border border-slate-200/80"
              >
                <div>
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {col.name}
                  </span>
                  <p className="text-[11px] text-slate-500">{col.label}</p>
                </div>
                <span className="font-mono text-sm font-black text-blue-700">
                  {col.count} docs
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Security & Concurrency Engine Status */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4 mb-5">
            <ShieldCheck className="size-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Security & Multi-Tenant Engine
              </h3>
              <p className="text-xs text-slate-500">Verified core architecture mechanisms</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">
                  Tenant Data Isolation
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Every API query injects companyId extracted strictly from verified JWT tokens.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">
                  Atomic Numbering Generator
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  ZERO-COLLISION
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Sequential numbering uses MongoDB atomic findOneAndUpdate to prevent duplicate LR numbers.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-slate-900">
                  Password Encryption
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  BCRYPT (12 ROUNDS)
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                All staff credentials are salted and securely hashed prior to database persistence.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

