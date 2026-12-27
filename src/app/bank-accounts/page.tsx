'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Edit3, Landmark, Loader2, Plus, Power, ShieldCheck, Trash2, X } from 'lucide-react';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const ETHIOPIAN_BANKS_AND_WALLETS = [
  'Commercial Bank of Ethiopia (CBE)',
  'Telebirr (Ethio Telecom)',
  'Awash Bank',
  'Dashen Bank',
  'Bank of Abyssinia (BOA)',
  'Cooperative Bank of Oromia (CBO)',
  'Hibret Bank',
  'Nib International Bank',
  'Wegagen Bank',
  'Zemen Bank',
  'Oromia Bank',
  'Berhan Bank',
];

interface BankAccountRow {
  id: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  masked_account_number: string;
  account_type: 'SAVINGS' | 'CHECKING' | 'BUSINESS' | 'COOPERATIVE' | 'MOBILE_WALLET';
  is_default: boolean;
  is_active: boolean;
  verification_status: string;
}

export default function BankAccountsPage() {
  const { t, trError } = useI18n();
  const { user } = useAuth();

  const [accounts, setAccounts] = useState<BankAccountRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState(ETHIOPIAN_BANKS_AND_WALLETS[0]);
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<BankAccountRow['account_type']>('SAVINGS');
  const [isDefault, setIsDefault] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<InlineFeedbackState | null>(null);

  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, InlineFeedbackState | null>>({});

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await apiRequest<BankAccountRow[]>('/bank-accounts/me');
      setAccounts(list || []);
    } catch {
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-slate-700">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  const resetForm = () => {
    setEditingId(null);
    setAccountHolderName('');
    setBankName(ETHIOPIAN_BANKS_AND_WALLETS[0]);
    setAccountNumber('');
    setAccountType('SAVINGS');
    setIsDefault(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/bank-accounts/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            accountHolderName: accountHolderName.trim(),
            bankName,
            accountNumber: accountNumber.trim(),
            accountType,
          }),
        });
        resetForm();
        await load();
        setFormFeedback({ type: 'ok', text: t.profile.saveProfileBtn });
      } else {
        await apiRequest('/bank-accounts', {
          method: 'POST',
          body: JSON.stringify({
            accountHolderName: accountHolderName.trim(),
            bankName,
            accountNumber: accountNumber.trim(),
            accountType: bankName.toLowerCase().includes('telebirr') ? 'MOBILE_WALLET' : accountType,
            isDefault,
          }),
        });
        resetForm();
        await load();
        setFormFeedback({ type: 'ok', text: t.profile.addBankAccountBtn });
      }
    } catch (err) {
      setFormFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setRowBusyId(id);
    setRowFeedback((p) => ({ ...p, [id]: null }));
    try {
      await apiRequest(`/bank-accounts/${id}/default`, { method: 'PATCH' });
      await load();
      setRowFeedback((p) => ({ ...p, [id]: { type: 'ok', text: t.profile.defaultBadge } }));
    } catch (err) {
      setRowFeedback((p) => ({
        ...p,
        [id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setRowBusyId(null);
    }
  };

  const handleToggleActive = async (acc: BankAccountRow) => {
    setRowBusyId(acc.id);
    setRowFeedback((p) => ({ ...p, [acc.id]: null }));
    try {
      await apiRequest(`/bank-accounts/${acc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !acc.is_active }),
      });
      await load();
      setRowFeedback((p) => ({
        ...p,
        [acc.id]: { type: 'ok', text: !acc.is_active ? t.profile.activeBadge : t.profile.pausedBadge },
      }));
    } catch (err) {
      setRowFeedback((p) => ({
        ...p,
        [acc.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setRowBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (typeof window !== 'undefined' && !window.confirm(t.common.deleteConfirm)) return;
    setRowBusyId(id);
    setRowFeedback((p) => ({ ...p, [id]: null }));
    try {
      await apiRequest(`/bank-accounts/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setRowFeedback((p) => ({
        ...p,
        [id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setRowBusyId(null);
    }
  };

  const startEdit = (acc: BankAccountRow) => {
    setEditingId(acc.id);
    setAccountHolderName(acc.account_holder_name);
    setBankName(acc.bank_name);
    setAccountNumber(acc.account_number);
    setAccountType(acc.account_type);
    setFormFeedback(null);
  };

  return (
    <WorkspaceGuard>
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-700 border border-emerald-200">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.profile.bankAccountsTitle}</h1>
            <p className="mt-0.5 text-sm text-slate-600">Add and manage your bank or Telebirr accounts for receiving payments.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-brand-800 border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>ETB / Telebirr Verified Payouts</span>
          </span>
        </div>
      </div>

      {/* Add / Edit Bank or Telebirr Form (Strictly NO Bank Branch field) */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? t.profile.editBankBtn : t.profile.addBankAccountBtn}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t.profile.cancelEditBtn}</span>
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">{t.profile.bankNameLabel}</label>
            <select
              value={bankName}
              onChange={(e) => {
                const v = e.target.value;
                setBankName(v);
                if (v.toLowerCase().includes('telebirr')) setAccountType('MOBILE_WALLET');
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {ETHIOPIAN_BANKS_AND_WALLETS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">{t.profile.accountHolderLabel}</label>
            <input
              type="text"
              required
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              placeholder={user.fullName}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">{t.profile.accountNumberLabel}</label>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={bankName.toLowerCase().includes('telebirr') ? '+251911000000' : '1000245891234'}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">{t.profile.accountTypeLabel}</label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as BankAccountRow['account_type'])}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="SAVINGS">Savings</option>
              <option value="CHECKING">Checking</option>
              <option value="BUSINESS">Business</option>
              <option value="COOPERATIVE">Cooperative</option>
              <option value="MOBILE_WALLET">Telebirr / Mobile Wallet</option>
            </select>
          </div>
        </div>

        {!editingId && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>{t.profile.setDefaultBtn}</span>
          </label>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>{editingId ? t.profile.saveProfileBtn : t.profile.addBankAccountBtn}</span>
          </button>
          <div>
            <InlineFeedback feedback={formFeedback} />
          </div>
        </div>
      </form>

      {/* Accounts List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
          <span>{t.common.loading}</span>
        </div>
      ) : accounts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.common.noData}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {accounts.map((acc) => {
            const busy = rowBusyId === acc.id;
            return (
              <div
                key={acc.id}
                className={`flex h-full flex-col justify-between rounded-2xl border p-5 shadow-sm transition ${
                  acc.is_default ? 'border-brand-400 bg-emerald-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{acc.bank_name}</h3>
                      {acc.is_default && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t.profile.defaultBadge}</span>
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          acc.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {acc.is_active ? t.profile.activeBadge : t.profile.pausedBadge}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-700 break-words">{acc.account_holder_name}</p>
                    <p className="mt-1 font-mono text-sm font-bold text-brand-900 break-all">{acc.masked_account_number}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {acc.account_type} · {acc.verification_status}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => startEdit(acc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{t.profile.editBankBtn}</span>
                  </button>
                  {!acc.is_default && acc.is_active && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSetDefault(acc.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-brand-800 hover:bg-emerald-100"
                    >
                      {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                      <span>{t.profile.setDefaultBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleActive(acc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{t.profile.toggleActiveBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(acc.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.common.delete}</span>
                  </button>
                </div>
                <InlineFeedback feedback={rowFeedback[acc.id]} />
              </div>
            );
          })}
        </div>
      )}
    </div>
    </WorkspaceGuard>
  );
}
