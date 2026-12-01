"use client";
import { useState } from "react";
import CustomSelect from "@/components/shell/CustomSelect";
import type { IwcChecklistItem, IwcStatus } from "@/features/iwc/iwcData";
import { updateChecklistItem } from "@/features/iwc/iwcStore";

type IwcChecklistUpdateDialogProps = {
  item: IwcChecklistItem;
  onClose: () => void;
  onSaved: () => void;
};

export default function IwcChecklistUpdateDialog({ item, onClose, onSaved }: IwcChecklistUpdateDialogProps) {
  const [status, setStatus] = useState<IwcStatus>(item.status);
  const [followPoint, setFollowPoint] = useState(item.followPoint);
  const [deadline, setDeadline] = useState(item.deadline);

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateChecklistItem(item.id, { status, followPoint, deadline });
    onSaved();
    onClose();
  };

  return (
    <div className="repair-modal-backdrop" onMouseDown={onClose}>
      <form className="repair-dialog" onMouseDown={(event) => event.stopPropagation()} onSubmit={save}>
        <div className="repair-dialog-head">
          <div>
            <h2>Update Checklist</h2>
            <p>{item.category} • {item.subject}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="repair-form">
          <label>Status
            <CustomSelect value={status} options={["Complete", "UnComplete"]} onChange={(next) => setStatus(next as IwcStatus)} />
          </label>
          <label>Poin Follow
            <textarea rows={4} value={followPoint} onChange={(event) => setFollowPoint(event.target.value)} placeholder="Poin follow" />
          </label>
          <label>Deadline
            <input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} required />
          </label>
        </div>
        <div className="repair-dialog-actions">
          <button type="button" className="repair-outline" onClick={onClose}>Batal</button>
          <button type="submit" className="repair-primary">Simpan</button>
        </div>
      </form>
    </div>
  );
}
