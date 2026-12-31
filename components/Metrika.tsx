"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CHOICE_EVENT, createPublicAnalytics, type ConsentChoice } from "@/lib/analytics";
import { YM_ID } from "@/lib/metrika";

/** The only entry point to optional analytics. Nothing is rendered/loaded on SSR. */
export default function Metrika({ publicPaths }: { publicPaths: readonly string[] }) {
  const pathname = usePathname();
  const runtime = useRef<ReturnType<typeof createPublicAnalytics> | null>(null);
  const [choice, setChoice] = useState<ConsentChoice>(null);
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);

  useEffect(() => {
    if (!YM_ID) return;
    const controller = createPublicAnalytics(window, document, YM_ID, publicPaths, (next, failed) => {
      setChoice(next);
      setStorageFailed(Boolean(failed));
    });
    runtime.current = controller;
    setEligible(controller.eligible());
    setReady(true);
    const refreshEligibility = () => setEligible(controller.eligible());
    const open = () => { setOpened(true); refreshEligibility(); };
    window.addEventListener(CHOICE_EVENT, open);
    window.addEventListener("popstate", refreshEligibility);
    window.addEventListener("hashchange", refreshEligibility);
    window.addEventListener("vintazh:urlchange", refreshEligibility);
    return () => {
      window.removeEventListener(CHOICE_EVENT, open);
      window.removeEventListener("popstate", refreshEligibility);
      window.removeEventListener("hashchange", refreshEligibility);
      window.removeEventListener("vintazh:urlchange", refreshEligibility);
      controller.dispose();
      runtime.current = null;
    };
  }, [publicPaths]);

  useEffect(() => {
    runtime.current?.routeChanged();
    setEligible(runtime.current?.eligible() ?? false);
  }, [pathname]);

  if (!YM_ID || !ready || (!opened && !storageFailed && (choice !== null || !eligible))) return null;

  function choose(next: Exclude<ConsentChoice, null>) {
    const saved = runtime.current?.choose(next);
    setEligible(runtime.current?.eligible() ?? false);
    setOpened(!saved);
  }

  return (
    <aside className="analytics-choice" role="region" aria-label="Настройки статистики посещений">
      <div>
        <p className="analytics-choice__title">Статистика посещений — по вашему выбору</p>
        <p>
          С вашего разрешения Яндекс Метрика помогает нам понять, какие общедоступные
          страницы интересны посетителям. Используются cookie и сведения об устройстве
          и посещениях. Не передаём данные формы заказа и не включаем запись сессий.
          Отказ не влияет на покупки. Измените выбор внизу любой страницы.
          {" "}<a href="/privacy/">Подробнее в политике</a>.
        </p>
        {storageFailed && <p role="status">Не удалось сохранить выбор в браузере. Статистика отключена в этой вкладке.</p>}
        {opened && <p>Текущий выбор: {choice === "allowed" ? "разрешено" : choice === "denied" ? "отклонено" : "не задано"}.</p>}
        {opened && !eligible && <p>На этой странице статистика не собирается. При разрешении сбор возможен после открытия новой общедоступной страницы без параметров адреса.</p>}
      </div>
      <div className="analytics-choice__actions">
        <button type="button" className="analytics-choice__button" onClick={() => choose("allowed")}>Разрешить</button>
        <button type="button" className="analytics-choice__button" onClick={() => choose("denied")}>Отказаться</button>
      </div>
    </aside>
  );
}

export function AnalyticsSettingsButton() {
  if (!YM_ID) return null;
  return (
    <button type="button" className="footer__analytics" onClick={() => window.dispatchEvent(new Event(CHOICE_EVENT))}>
      Настройки статистики
    </button>
  );
}
