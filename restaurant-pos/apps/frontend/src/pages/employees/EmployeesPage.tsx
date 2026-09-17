import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

interface User     { id: string; name: string; email: string; role: string }
interface Employee {
  id: string; employeeCode: string; designation: string;
  department: string; salary: number; joinedAt: string; isActive: boolean;
  user: { name: string; email: string; phone?: string; role: string };
}

const EMPTY_FORM = {
  userId: '', employeeCode: '', designation: '',
  department: '', salary: '', joinedAt: '',
};

// Combine a date string "YYYY-MM-DD" and time string "HH:MM"
// into a full ISO datetime the backend can parse with new Date()
function toISO(date: string, time: string): string | undefined {
  if (!date || !time) return undefined;
  return new Date(`${date}T${time}:00`).toISOString();
}

export default function EmployeesPage() {
  const user = useAuthStore((s) => s.user);
  const qc   = useQueryClient();

  const [modal, setModal]       = useState<'add' | 'attendance' | null>(null);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [form, setForm]         = useState({ ...EMPTY_FORM });
  const [attForm, setAttForm]   = useState({
    date: new Date().toISOString().split('T')[0],
    checkIn: '', checkOut: '', status: 'PRESENT',
  });

  // ── Fetch existing users so the "Add Employee" form shows a dropdown
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users-list', user?.branchId],
    queryFn: async () =>
      (await api.get(`/users?branchId=${user?.branchId ?? ''}`)).data.data,
    enabled: modal === 'add',   // only load when modal is open
  });

  // ── Fetch employees
  const { data: employees = [], isLoading } = useQuery<Employee[]>({
    queryKey: ['employees', user?.branchId],
    queryFn: async () =>
      (await api.get(`/employees?branchId=${user?.branchId ?? ''}`)).data.data,
  });

  // ── Add employee mutation
  const saveMutation = useMutation({
    mutationFn: () =>
      api.post('/employees', {
        userId:       form.userId,
        branchId:     user?.branchId,
        employeeCode: form.employeeCode,
        designation:  form.designation,
        department:   form.department,
        salary:       Number(form.salary),
        joinedAt:     form.joinedAt,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      setModal(null);
      toast.success('Employee added successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to add employee');
    },
  });

  // ── Attendance mutation — FIX: send full ISO datetime, not bare "HH:MM"
  const attMutation = useMutation({
    mutationFn: () =>
      api.post(`/employees/${selected!.id}/attendance`, {
        date:     attForm.date,
        status:   attForm.status,
        checkIn:  toISO(attForm.date, attForm.checkIn),
        checkOut: toISO(attForm.date, attForm.checkOut),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      setModal(null);
      toast.success('Attendance saved');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save attendance');
    },
  });

  // ── Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] });
      toast.success('Employee removed');
    },
    onError: () => toast.error('Failed to remove employee'),
  });

  // ── Derived: is the Add button disabled?
  const canSubmit =
    form.userId &&
    form.employeeCode &&
    form.designation &&
    form.department &&
    form.salary &&
    form.joinedAt;

  return (
    <div className="page-section">

      {/* ── Page Header ── */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Employees</h1>
          <p className="page-subtitle">{employees.length} staff members</p>
        </div>
        <div className="page-header-actions">
          <button
            className="btn btn-primary"
            onClick={() => { setForm({ ...EMPTY_FORM }); setModal('add'); }}
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* ── Employee Table ── */}
      <div className="table-wrap">
        {isLoading ? (
          <div className="loading-center">
            <span className="spinner spinner-dark" /> Loading employees…
          </div>
        ) : employees.length === 0 ? (
          <div className="table-empty">
            <div style={{ fontSize: 40, marginBottom: 'var(--sp-3)' }}>👤</div>
            <div className="table-empty-text">No employees added yet</div>
            <div className="table-empty-sub">Click "+ Add Employee" to get started</div>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Code</th>
                  <th>Role</th>
                  <th>Designation</th>
                  <th>Department</th>
                  <th>Salary</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                        <div style={{
                          width: 36, height: 36, borderRadius: '50%',
                          background: 'var(--grad-primary)', color: '#fff',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: 'var(--text-sm)', flexShrink: 0,
                        }}>
                          {emp.user.name[0].toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--text)' }}>
                            {emp.user.name}
                          </div>
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                            {emp.user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                      {emp.employeeCode}
                    </td>
                    <td>
                      <span className="badge badge-primary">{emp.user.role}</span>
                    </td>
                    <td className="col-muted">{emp.designation}</td>
                    <td className="col-muted">{emp.department}</td>
                    <td className="col-amount">₹{Number(emp.salary).toLocaleString('en-IN')}</td>
                    <td className="col-muted">
                      {new Date(emp.joinedAt).toLocaleDateString('en-IN')}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => { setSelected(emp); setModal('attendance'); }}
                        >
                          Attendance
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => {
                            if (window.confirm(`Remove ${emp.user.name}?`)) {
                              deleteMutation.mutate(emp.id);
                            }
                          }}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════
          ADD EMPLOYEE MODAL
          FIX 1: userId is now a <select> dropdown of real users
          FIX 2: all fields validated before enabling Save button
         ══════════════════════════════════════════════════════ */}
      {modal === 'add' && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Add Employee</span>
              <button className="modal-close" onClick={() => setModal(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--sp-4)' }}>

                {/* FIX: User dropdown instead of free-text ID */}
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Select User *</label>
                  <select
                    className="form-select"
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  >
                    <option value="">— Select a user —</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email}) — {u.role}
                      </option>
                    ))}
                  </select>
                  <span className="form-hint">
                    Only users already registered in the system appear here.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Employee Code *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="EMP001"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Designation *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Head Chef"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Department *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Kitchen"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Monthly Salary (₹) *</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="25000"
                    min="0"
                    value={form.salary}
                    onChange={(e) => setForm({ ...form, salary: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Joining Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.joinedAt}
                    onChange={(e) => setForm({ ...form, joinedAt: e.target.value })}
                  />
                </div>

              </div>

              {saveMutation.isError && (
                <p className="form-error" style={{ marginTop: 'var(--sp-3)' }}>
                  {(saveMutation.error as any)?.response?.data?.message ?? 'Failed to add employee. Check all fields.'}
                </p>
              )}
            </div>

            <div className="modal-footer">
              <button
                className="btn btn-ghost"
                style={{ flex: 1 }}
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={saveMutation.isPending || !canSubmit}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending
                  ? <><span className="spinner" style={{ marginRight: 6 }} />Saving…</>
                  : 'Add Employee'
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          ATTENDANCE MODAL
          FIX: checkIn/checkOut combined with date → full ISO string
         ══════════════════════════════════════════════════════ */}
      {modal === 'attendance' && selected && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-header">
              <div>
                <div className="modal-title">Mark Attendance</div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                  {selected.user.name}
                </div>
              </div>
              <button className="modal-close" onClick={() => setModal(null)}>✕</button>
            </div>

            <div className="modal-body space-y-4">
              <div className="form-group">
                <label className="form-label">Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={attForm.date}
                  onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={attForm.status}
                  onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                >
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="LEAVE">Leave</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)' }}>
                <div className="form-group">
                  <label className="form-label">Check In</label>
                  <input
                    type="time"
                    className="form-input"
                    value={attForm.checkIn}
                    onChange={(e) => setAttForm({ ...attForm, checkIn: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Check Out</label>
                  <input
                    type="time"
                    className="form-input"
                    value={attForm.checkOut}
                    onChange={(e) => setAttForm({ ...attForm, checkOut: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="btn btn-ghost"
                style={{ flex: 1 }}
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={attMutation.isPending || !attForm.date}
                onClick={() => attMutation.mutate()}
              >
                {attMutation.isPending
                  ? <><span className="spinner" style={{ marginRight: 6 }} />Saving…</>
                  : 'Save Attendance'
                }
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
