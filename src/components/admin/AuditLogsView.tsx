import React from 'react';
import { ShieldCheck, History, User, Clock, AlertTriangle, ScrollText } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { useCRMData } from '../../contexts/CRMDataContext';
import { formatDate } from '../../utils/timezone';

export const AuditLogsView: React.FC = () => {
  const { auditLogs } = useCRMData();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="page-title">Audit Ledger</h2>
        <p className="page-description">Immutable trail of all pricing changes, reassignments, and stage edits.</p>
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Previous</th>
              <th>New Value</th>
              <th>Modified By</th>
            </tr>
          </thead>
          <tbody>
            {auditLogs.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={ScrollText}
                    compact
                    title="No activity recorded yet"
                    description="Sign-ins, lead changes and admin actions are logged here automatically."
                  />
                </td>
              </tr>
            ) : (
              auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="tabular-nums text-xs text-slate-500">
                    {formatDate(log.createdAt)} {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td><span className="badge badge-slate">{log.action}</span></td>
                  <td className="font-semibold text-slate-800">{log.entityName}</td>
                  <td className="tabular-nums text-red-600 line-through">{log.oldValue}</td>
                  <td className="tabular-nums font-semibold text-emerald-700">{log.newValue}</td>
                  <td className="text-slate-700">{log.userName}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
