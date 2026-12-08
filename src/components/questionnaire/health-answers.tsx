"use client";

import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { readHealthAnswersAction, type HealthAnswer } from "@/app/trener/health-actions";
import { formatAnswer } from "./answers-view";
import { Button } from "@/components/ui/button";
import type { Question } from "@/lib/questionnaire/logic";
import { t } from "@/lib/i18n/sr";

const copy = t.questionnaire.healthAccess;

export function HealthAnswers({ submissionId, questions }: { submissionId: string; questions: Question[] }) {
  const [answers, setAnswers] = useState<HealthAnswer[] | null>(null);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  function reveal() {
    setError(false);
    start(async () => {
      try {
        const result = await readHealthAnswersAction(submissionId);
        if (!result.ok) { setError(true); return; }
        setAnswers(result.data);
      } catch {
        setError(true);
      }
    });
  }

  if (!questions.length) return null;
  const labels = new Map(questions.map((question) => [question.id, question]));
  return (
    <section className="grid gap-3 rounded-[20px] border border-line bg-surface p-5">
      <h3 className="flex items-center gap-2 text-[15px] font-bold"><Lock className="size-4" aria-hidden />{copy.title}</h3>
      {error && <p className="text-sm text-danger" role="alert">{copy.unavailable}</p>}
      {answers === null ? (
        <Button type="button" variant="secondary" loading={pending} onClick={reveal}>{copy.show}</Button>
      ) : (
        <>
          {answers.length === 0 && <p className="text-sm text-muted">{copy.empty}</p>}
          <dl className="grid gap-3">
            {answers.map((answer) => {
              const question = labels.get(answer.question_id);
              if (!question) return null;
              return (
                <div key={answer.answer_id} className="grid gap-2 border-b border-line pb-3 last:border-0">
                  <dt className="text-sm text-muted">{question.label}</dt>
                  <dd className="whitespace-pre-wrap">{formatAnswer(question, answer.value)}</dd>
                </div>
              );
            })}
          </dl>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => setAnswers(null)}>{copy.hide}</Button>
        </>
      )}
    </section>
  );
}
