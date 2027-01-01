"use client";
import { useState, type ReactNode } from "react";
import { Activity, Dumbbell } from "lucide-react";

export function WorkoutTabs({
  children,
  cardio,
  en,
}: {
  children: ReactNode;
  cardio: ReactNode;
  en: boolean;
}) {
  const [showCardio, setCardio] = useState(false);
  return (
    <>
      <div
        className="week-switch"
        role="group"
        aria-label={en ? "Training type" : "Tipo de treino"}
      >
        <button
          type="button"
          aria-pressed={!showCardio}
          onClick={() => setCardio(false)}
        >
          <Dumbbell size={17} />
          {en ? "Strength" : "Musculação"}
        </button>
        <button
          type="button"
          aria-pressed={showCardio}
          onClick={() => setCardio(true)}
        >
          <Activity size={18} />
          Cardio
        </button>
      </div>
      <div hidden={showCardio}>{children}</div>
      <div hidden={!showCardio}>{cardio}</div>
    </>
  );
}
