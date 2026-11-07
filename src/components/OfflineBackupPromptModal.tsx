import React, { useState } from 'react';
import { 
  HardDrive, Download, X, ShieldCheck, CheckCircle2, 
  Laptop, Clock, Database, FileJson, RefreshCw, BellRing 
} from 'lucide-react';
import { api } from '../services/api';

interface Props {
  onClose: () => void;
  onConfirmExit?: () => void;
  isLogoutAction?: boolean;
  mode?: 'exit' | 'logout' | 'scheduled';
  intervalMinutes?: number;
  lastAutoSavedAt?: string;
  onSnooze?: (minutes: number) => void;
  onBackupCompleted?: (format: 'sqlite' | 'json') => void;
}

export const OfflineBackupPromptModal: React.FC<Props> = ({ 
  onClose, 
  onConfirmExit,
  isLogoutAction = false,
  mode,
  intervalMinutes = 60,
  lastAutoSavedAt,
  onSnooze,
  onBackupCompleted
}) => {
  const effectiveMode: 'exit' | 'logout' | 'scheduled' =
    mode || (isLogoutAction ? 'logout' : 'exit');

  const [downloaded, setDownloaded] = useState(false);
  const [downloadedFileLabel, setDownloadedFileLabel] = useState<string>('');
  const [isExportingSqlite, setIsExportingSqlite] = useState(false);
  const [isExportingJson, setIsExportingJson] = useState(false);

  const formatIntervalLabel = (mins: number) => {
    if (mins === 60) return 'Every 1 Hour';
    if (mins % 60 === 0) return `Every ${mins / 60} Hours`;
    return `Every ${mins} Minutes`;
  };

  const handleDownloadSqlite = async () => {
    setIsExportingSqlite(true);
    try {
      const res = await api.exportSqliteDatabase();
      setDownloaded(true);
      setDownloadedFileLabel(res.filename || 'sri_murugan_transport.sqlite');
      if (onBackupCompleted) onBackupCompleted('sqlite');
    } catch (err) {
      console.error(err);
    } finally {
      setIsExportingSqlite(false);
    }
  };

  const handleDownloadJson = async () => {
    setIsExportingJson(true);
    try {
      await api.exportLocalDiskBackup();
      setDownloaded(true);
      setDownloadedFileLabel(`sri_murugan_backup_${new Date().toISOString().split('T')[0]}.json`);
      if (onBackupCompleted) onBackupCompleted('json');
    } catch (err) {
      console.error(err);
    } finally {
      setIsExportingJson(false);
    }
  };

  const handleProceedExit = () => {
    if (onConfirmExit) {
      onConfirmExit();
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 p-5 text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              effectiveMode === 'scheduled'
                ? 'bg-blue-500/20 border-blue-400/40 text-blue-300'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-400'
            }`}>
              {effectiveMode === 'scheduled' ? (
                <BellRing className="w-5 h-5" />
              ) : (
                <HardDrive className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base">
                  {effectiveMode === 'scheduled'
                    ? 'Scheduled Local Disk Backup Reminder'
                    : effectiveMode === 'logout'
                    ? 'Backup Data Before Sign Out?'
                    : 'Backup Data to Local Disk?'}
                </h3>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {effectiveMode === 'scheduled'
                  ? `${formatIntervalLabel(intervalMinutes)} Scheduled Safety Check · 100% Offline PC Protection`
                  : '100% Offline Local PC Disk Protection'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Background Auto-Save Status Strip */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="font-bold text-slate-900 block">
                  Background Auto-Save is Active
                </span>
                <span className="text-[11px] text-slate-500">
                  In-app changes are automatically flushed to local storage & embedded SQLite{lastAutoSavedAt ? ` (Last synced: ${lastAutoSavedAt})` : ''}.
                </span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px] uppercase shrink-0">
              Auto-Saved
            </span>
          </div>

          <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 leading-relaxed">
            <span className="font-bold block mb-1">
              {effectiveMode === 'scheduled'
                ? 'Save an External Snapshot File to Your Local Hard Drive'
                : 'Sri Murugan Transport Offline Safety'}
            </span>
            {effectiveMode === 'scheduled'
              ? `Your ${formatIntervalLabel(intervalMinutes).toLowerCase()} backup reminder has triggered. Save a portable SQLite (.sqlite) or JSON (.json) snapshot file to your PC Downloads / external drive to keep an off-browser copy of all recent LRs, payments, and ledgers.`
              : 'All your LR bookings, party ledgers, vehicle master records, and financial payments are saved locally on this computer. Downloading a local backup creates a standalone snapshot file on your PC hard drive.'}
          </div>

          {downloaded ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-xs text-emerald-800 font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                Saved <strong>{downloadedFileLabel}</strong> to your PC Downloads folder! Scheduled backup timer has been reset.
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Recommended: Save a local disk copy every {intervalMinutes === 60 ? '1 hour' : `${intervalMinutes} mins`} during active booking shifts.</span>
            </div>
          )}

          {/* Action Buttons: Save .SQLITE or .JSON */}
          <div className="space-y-2.5 pt-1">
            <button
              onClick={handleDownloadSqlite}
              disabled={isExportingSqlite || isExportingJson}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <Database className="w-4 h-4" />
              <span>
                {isExportingSqlite
                  ? 'Exporting SQLite Database...'
                  : 'Save Portable SQLite Database (.sqlite) to Disk'}
              </span>
            </button>

            <button
              onClick={handleDownloadJson}
              disabled={isExportingSqlite || isExportingJson}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <FileJson className="w-4 h-4" />
              <span>
                {isExportingJson
                  ? 'Generating JSON Backup...'
                  : 'Save Full JSON Archive (.json) to Local Disk'}
              </span>
            </button>

            {/* Mode-Specific Secondary Controls */}
            {effectiveMode === 'scheduled' ? (
              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onSnooze) onSnooze(15);
                      else onClose();
                    }}
                    className="flex items-center gap-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Snooze 15m</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSnooze) onSnooze(60);
                      else onClose();
                    }}
                    className="flex items-center gap-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Remind in 1 Hour</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="py-2 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  {downloaded ? 'Done — Continue Working' : 'Dismiss & Continue'}
                </button>
              </div>
            ) : downloaded ? (
              <button
                onClick={handleProceedExit}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer"
              >
                <span>{effectiveMode === 'logout' ? 'Proceed to Sign Out' : 'Done / Stay or Close'}</span>
              </button>
            ) : (
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleProceedExit}
                  className="flex-1 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer text-center"
                >
                  {effectiveMode === 'logout' ? 'Sign Out Without Backup' : 'Continue Without Backup'}
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-2.5 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer text-center"
                >
                  Cancel / Stay in App
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="px-6 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-400 flex items-center justify-between">
          <span className="flex items-center gap-1 font-mono">
            <Laptop className="w-3.5 h-3.5" />
            Local Disk Only
          </span>
          <span>Schedule configurable in Company Settings</span>
        </div>
      </div>
    </div>
  );
};
