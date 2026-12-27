import { VibrationChart } from "@/components/Charts/VibrationChart";
import { TiltMonitor } from "@/components/Simulation/TiltMonitor";
import { HealthTrend } from "@/components/Charts/HealthTrend";
import { PageIntro } from "@/components/Layout/PageIntro";

export default function MonitoringPage() {
  return (
    <div className="mx-auto max-w-[1280px] space-y-6 pb-12">
      <PageIntro eyebrow="Monitoring" title="Scenario trends" description="Review simulated vibration and orientation or manually entered values." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <VibrationChart />
          <HealthTrend />
        </div>
        <div className="lg:col-span-1 space-y-6">
          <TiltMonitor />
          <p>Software simulation only. No live measurements.</p>
        </div>
      </div>
    </div>
  );
}
