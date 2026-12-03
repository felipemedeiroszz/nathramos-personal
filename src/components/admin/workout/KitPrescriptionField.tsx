"use client";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useAsyncTransition } from "@/hooks/useAsyncTransition";
import { saveKitItemPrescriptionAction } from "@/app/actions/workouts";
import { workoutPrescriptionSchema } from "@/schemas/workouts";

export function KitPrescriptionField({ itemId, value, locale, onSaved }: {
  itemId: string;
  value: { sets: number; reps: string | null; drop_sets: number } | null;
  locale: string;
  onSaved: () => void;
}) {
  const [sets, setSets] = useState(String(value?.sets ?? 3));
  const [reps, setReps] = useState(value?.reps ?? "");
  const [drops, setDrops] = useState(String(value?.drop_sets ?? 0));
  const [error, setError] = useState("");
  const [busy, startSaving] = useAsyncTransition();
  useEffect(() => {
    setSets(String(value?.sets ?? 3));
    setReps(value?.reps ?? "");
    setDrops(String(value?.drop_sets ?? 0));
  }, [value?.sets, value?.reps, value?.drop_sets]);
  const en = locale === "en-US";
  const parsed = workoutPrescriptionSchema.safeParse({
    sets: /^\d+$/.test(sets) ? Number(sets) : NaN,
    reps,
    drop_sets: /^\d+$/.test(drops) ? Number(drops) : NaN,
  });
  const unchanged = value && Number(sets) === value.sets &&
    reps.trim() === value.reps && Number(drops) === value.drop_sets;

  return (
    <fieldset disabled={busy} className="min-w-64 space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs">
          {en ? "Sets" : "Séries"}
          <Input aria-label={en ? "Sets" : "Séries"} type="number" min={1} max={20}
            step={1} value={sets} onChange={event => setSets(event.target.value)} />
        </label>
        <label className="text-xs">
          {en ? "Reps/set" : "Repetições/série"}
          <Input aria-label={en ? "Repetitions per set" : "Repetições por série"}
            value={reps} maxLength={100} placeholder="10–12"
            onChange={event => setReps(event.target.value)} />
        </label>
        <label className="text-xs">
          {en ? "Drops/set" : "Drops/série"}
          <Input aria-label={en ? "Drops per set" : "Drops por série"} type="number"
            min={0} max={10} step={1} value={drops} onChange={event => setDrops(event.target.value)} />
        </label>
      </div>
      <p className="text-xs text-text-secondary">
        {en ? "0 drops means a standard set." : "0 drops significa série normal."}
      </p>
      <Button type="button" variant="secondary" size="sm"
        disabled={busy || !value || !parsed.success || !!unchanged}
        onClick={() => {
          if (!parsed.success || !value) return;
          void startSaving(async () => {
            setError("");
            try {
              const result = await saveKitItemPrescriptionAction(itemId, parsed.data, value);
              if (!result.success) setError(result.message);
              else onSaved();
            } catch {
              setError(en ? "Could not save. Try again." : "Não foi possível salvar. Tente novamente.");
            }
          });
        }}>
        {busy ? "…" : en ? "Save" : "Salvar"}
      </Button>
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
    </fieldset>
  );
}
