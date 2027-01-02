import React, { useEffect, useState } from 'react';
import { Check, Plus, RefreshCw, Trash2, UserPlus, X } from 'lucide-react';
import {
  addSection,
  approveAccessRequest,
  declineAccessRequest,
  deleteAccessRequest,
  deleteSection,
  ensureDefaultSections,
  getStoreSettings,
  inviteStaffEmail,
  listAccessRequests,
  listRoles,
  listStaffAllowlist,
  removeStaffInvite,
  saveStoreSettings,
  updateRoleStatus,
} from '../lib/db';
import { friendlyErrorMessage } from '../lib/firebase';
import { DEFAULT_SETTINGS } from '../lib/format';
import type {
  AccessRequestRecord,
  RoleRecord,
  SectionRecord,
  StaffAllowlistEntry,
  StoreSettingsRecord,
} from '../lib/types';
import {
  inputClass,
  labelClass,
  PrimaryButton,
  SectionIcon,
  StatusLabel,
  type ToastMessage,
} from '../components/ui';

const ICON_OPTIONS = ['Package', 'Pill', 'Sparkles', 'Cookie', 'Droplets', 'Shirt', 'HeartPulse', 'Tag'];

export function SettingsPage({
  userRole,
  onToast,
  onSettingsChanged,
}: {
  userRole: RoleRecord;
  onToast: (msg: Omit<ToastMessage, 'id'>) => void;
  onSettingsChanged: () => void;
}) {
  const [settings, setSettings] = useState<Omit<StoreSettingsRecord, 'updatedAt'>>(DEFAULT_SETTINGS);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [invites, setInvites] = useState<StaffAllowlistEntry[]>([]);
  const [requests, setRequests] = useState<AccessRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionIcon, setNewSectionIcon] = useState('Package');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [st, sec, rls, inv, reqs] = await Promise.all([
        getStoreSettings(),
        ensureDefaultSections(true),
        listRoles(),
        listStaffAllowlist(),
        listAccessRequests(),
      ]);
      setSettings({
        storeName: st.storeName,
        address: st.address || '',
        phone: st.phone || '',
        targetMarginPct: st.targetMarginPct,
        minMarginPct: st.minMarginPct,
        slowMoverDays: st.slowMoverDays,
        slowMoverMaxSold: st.slowMoverMaxSold,
        currency: 'NGN',
      });
      setSections(sec);
      setRoles(rls);
      setInvites(inv);
      setRequests(reqs);
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettings({
        ...settings,
        targetMarginPct: Math.min(95, Math.max(0, Number(settings.targetMarginPct) || 20)),
        minMarginPct: Math.min(95, Math.max(0, Number(settings.minMarginPct) || 10)),
        slowMoverDays: Math.min(365, Math.max(7, Number(settings.slowMoverDays) || 60)),
        slowMoverMaxSold: Math.max(0, Number(settings.slowMoverMaxSold) || 3),
      });
      onToast({ tone: 'success', text: 'Store settings saved.' });
      onSettingsChanged();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    try {
      await addSection(newSectionName, newSectionIcon);
      setNewSectionName('');
      onToast({ tone: 'success', text: `Added section "${newSectionName.trim()}".` });
      await loadAll();
      onSettingsChanged();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  const handleRemoveSection = async (sec: SectionRecord) => {
    try {
      await deleteSection(sec.sectionId);
      onToast({ tone: 'success', text: `Removed section "${sec.name}".` });
      await loadAll();
      onSettingsChanged();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffEmail.trim() || !staffEmail.includes('@')) {
      onToast({ tone: 'error', text: 'Enter a valid Google email address.' });
      return;
    }
    try {
      await inviteStaffEmail({
        email: staffEmail,
        displayName: staffName,
        addedByUid: userRole.uid,
      });
      setStaffEmail('');
      setStaffName('');
      onToast({ tone: 'success', text: 'Staff email added to team allowlist.' });
      await loadAll();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  const handleApproveRequest = async (req: AccessRequestRecord) => {
    try {
      await approveAccessRequest(req);
      onToast({ tone: 'success', text: `${req.displayName} approved as Staff.` });
      await loadAll();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  const handleDeclineRequest = async (req: AccessRequestRecord) => {
    try {
      await declineAccessRequest(req.uid);
      onToast({ tone: 'success', text: `Declined request from ${req.email}.` });
      await loadAll();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  const handleDeleteRequest = async (req: AccessRequestRecord) => {
    try {
      await deleteAccessRequest(req.uid);
      await loadAll();
    } catch (err) {
      onToast({ tone: 'error', text: friendlyErrorMessage(err) });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-44 rounded bg-[#F5D6C3] animate-pulse" />
        <div className="soft-card h-64 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1614] tracking-tight">Settings</h1>
        <p className="text-sm text-[#63534B] mt-1">
          Configure store details, pricing margins, slow-mover rules, sections, and staff access.
        </p>
      </div>

      {/* Store & Pricing Rules */}
      <form onSubmit={handleSaveSettings} className="soft-card p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-bold text-[#1A1614]">Store & margin rules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Store name</label>
            <input
              className={inputClass}
              value={settings.storeName}
              onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className={labelClass}>Phone number</label>
            <input
              className={inputClass}
              placeholder="+234…"
              value={settings.phone || ''}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Address (printed on receipts)</label>
            <input
              className={inputClass}
              placeholder="Street, city, state"
              value={settings.address || ''}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Target profit margin (%)</label>
            <input
              type="number"
              min={0}
              max={95}
              className={`${inputClass} tabular-nums`}
              value={settings.targetMarginPct}
              onChange={(e) => setSettings({ ...settings, targetMarginPct: Number(e.target.value) })}
            />
            <p className="text-xs text-[#8A766C] mt-1">Default 20%. Suggests new price when cost pushes margin below this.</p>
          </div>
          <div>
            <label className={labelClass}>Minimum margin floor (%)</label>
            <input
              type="number"
              min={0}
              max={95}
              className={`${inputClass} tabular-nums`}
              value={settings.minMarginPct}
              onChange={(e) => setSettings({ ...settings, minMarginPct: Number(e.target.value) })}
            />
            <p className="text-xs text-[#8A766C] mt-1">Lowest allowed discount margin before owner approval override.</p>
          </div>
          <div>
            <label className={labelClass}>Slow-mover window (days)</label>
            <input
              type="number"
              min={7}
              max={365}
              className={`${inputClass} tabular-nums`}
              value={settings.slowMoverDays}
              onChange={(e) => setSettings({ ...settings, slowMoverDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className={labelClass}>Slow-mover max units sold</label>
            <input
              type="number"
              min={0}
              max={1000}
              className={`${inputClass} tabular-nums`}
              value={settings.slowMoverMaxSold}
              onChange={(e) => setSettings({ ...settings, slowMoverMaxSold: Number(e.target.value) })}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <PrimaryButton type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </PrimaryButton>
        </div>
      </form>

      {/* Sections Manager */}
      <div className="soft-card p-6 sm:p-8 space-y-5">
        <h2 className="text-lg font-bold text-[#1A1614]">Inventory sections</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sections.map((s) => (
            <div
              key={s.sectionId}
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#FFF8F3] border border-[#EFE0D6]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SectionIcon name={s.icon} className="w-4 h-4 text-[#C4663A] shrink-0" />
                <span className="text-sm font-semibold text-[#1A1614] truncate">{s.name}</span>
              </div>
              {!s.isDefault && (
                <button
                  type="button"
                  onClick={() => void handleRemoveSection(s)}
                  aria-label={`Remove ${s.name}`}
                  className="p-1.5 rounded-lg text-[#63534B] hover:text-[#B91C1C] hover:bg-[#FEECEC]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
        <form onSubmit={handleAddSection} className="flex flex-col sm:flex-row gap-3 pt-2">
          <input
            className={inputClass}
            placeholder="Add new section (e.g., Baby Care)"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
          />
          <select
            className={`${inputClass} sm:w-44`}
            value={newSectionIcon}
            onChange={(e) => setNewSectionIcon(e.target.value)}
          >
            {ICON_OPTIONS.map((ic) => (
              <option key={ic} value={ic}>
                Icon: {ic}
              </option>
            ))}
          </select>
          <PrimaryButton type="submit">
            <Plus className="w-4 h-4" />
            Add section
          </PrimaryButton>
        </form>
      </div>

      {/* Team Access */}
      <div className="soft-card p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-[#1A1614]">Team access</h2>
          <p className="text-sm text-[#63534B] mt-1">
            Staff who sign in with Google appear below for one-click approval—no need to type their email manually. Costs, profit, expenses, imports, and settings remain strictly owner-only.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#C4663A]">
              Access requests ({requests.filter((r) => r.status === 'pending').length} waiting)
            </p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C4D46] hover:text-[#1A1614] px-2 py-1 rounded-lg hover:bg-[#FFF4EC] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
          {requests.length === 0 ? (
            <div className="px-4 py-4 rounded-2xl border border-[#EFE0D6] bg-[#FFFDFB] text-xs text-[#63534B]">
              No pending requests yet. When a new staff member clicks <span className="font-semibold text-[#1A1614]">Continue with Google</span>, they will appear here for one-click approval.
            </div>
          ) : (
            <div className="divide-y divide-[#F4E8DF] border border-[#F0C8AE] rounded-2xl overflow-hidden bg-[#FFF9F4]">
              {requests.map((req) => (
                <div key={req.uid} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1A1614] truncate">{req.displayName}</p>
                    <p className="text-xs text-[#63534B] truncate">{req.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel
                      tone={req.status === 'pending' ? 'amber' : 'red'}
                      label={req.status === 'pending' ? 'Waiting' : 'Declined'}
                    />
                    <button
                      type="button"
                      onClick={() => void handleApproveRequest(req)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F4A27A] hover:bg-[#EC9165] text-[#1A1614] text-xs font-semibold transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    {req.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => void handleDeclineRequest(req)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#EFE0D6] hover:bg-[#FEECEC] hover:text-[#B91C1C] text-[#5C4D46] text-xs font-semibold transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDeleteRequest(req)}
                        aria-label={`Remove request from ${req.email}`}
                        className="p-1.5 rounded-lg text-[#63534B] hover:text-[#B91C1C] hover:bg-[#FEECEC]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleInviteStaff} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3">
          <input
            className={inputClass}
            placeholder="Staff full name"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
          />
          <input
            type="email"
            className={inputClass}
            placeholder="Staff Google email"
            value={staffEmail}
            onChange={(e) => setStaffEmail(e.target.value)}
            required
          />
          <PrimaryButton type="submit">
            <UserPlus className="w-4 h-4" />
            Allow staff
          </PrimaryButton>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#63534B]">Active team accounts</p>
          <div className="divide-y divide-[#F4E8DF] border border-[#EFE0D6] rounded-2xl overflow-hidden">
            {roles.map((r) => (
              <div key={r.uid} className="px-4 py-3.5 bg-white flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1A1614] truncate">{r.displayName}</p>
                  <p className="text-xs text-[#63534B] truncate">
                    {r.email} · {r.role === 'owner' ? 'Owner' : 'Staff'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusLabel tone={r.active ? 'green' : 'amber'} label={r.active ? 'Active' : 'Paused'} />
                  {r.uid !== userRole.uid && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateRoleStatus(r.uid, r.role, !r.active);
                        await loadAll();
                      }}
                      className="text-xs font-semibold text-[#5C4D46] hover:text-[#1A1614] px-2.5 py-1.5 rounded-lg hover:bg-[#FFF4EC]"
                    >
                      {r.active ? 'Pause' : 'Restore'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {invites.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#63534B]">Invited staff emails</p>
            <div className="divide-y divide-[#F4E8DF] border border-[#EFE0D6] rounded-2xl overflow-hidden">
              {invites.map((inv) => (
                <div key={inv.emailKey} className="px-4 py-3 bg-[#FFFDFB] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1A1614] truncate">{inv.displayName}</p>
                    <p className="text-xs text-[#63534B] truncate">{inv.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!inv.emailKey) return;
                      await removeStaffInvite(inv.emailKey);
                      await loadAll();
                    }}
                    className="p-1.5 rounded-lg text-[#63534B] hover:text-[#B91C1C] hover:bg-[#FEECEC]"
                    aria-label={`Remove ${inv.email}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
