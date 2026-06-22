import { Plus, Trash2 } from "lucide-react";
import type { TimeSlotData } from "../../types";

interface TimeSlotFormProps {
  timeSlots: TimeSlotData[];
  onChange: (slots: TimeSlotData[]) => void;
}

export default function TimeSlotForm({
  timeSlots,
  onChange,
}: TimeSlotFormProps) {
  const updateSlot = (
    id: string,
    field: keyof Omit<TimeSlotData, "_quality">,
    value: string | number,
  ) => {
    onChange(
      timeSlots.map((slot) =>
        slot.id === id ? { ...slot, [field]: value } : slot,
      ),
    );
  };

  const addSlot = () => {
    const lastSlot = timeSlots[timeSlots.length - 1];
    const newId = String(Date.now());
    let newTime = "00:00-01:00";
    if (lastSlot) {
      const match = lastSlot.time.match(/(\d+):(\d+)-(\d+):(\d+)/);
      if (match) {
        const startHour = parseInt(match[3]);
        const endHour = startHour + 1;
        newTime = `${String(startHour).padStart(2, "0")}:00-${String(endHour).padStart(2, "0")}:00`;
      }
    }
    onChange([
      ...timeSlots,
      {
        id: newId,
        time: newTime,
        waterLevel: 3.0,
        flowRate: 1.0,
        rainfall: 0,
        windForce: 2,
        audienceDensity: 0.3,
      },
    ]);
  };

  const removeSlot = (id: string) => {
    if (timeSlots.length > 1) {
      onChange(timeSlots.filter((slot) => slot.id !== id));
    }
  };

  const fields = [
    { key: "time", label: "时段", type: "text", placeholder: "08:00-09:00" },
    { key: "waterLevel", label: "水位(米)", type: "number", step: "0.1" },
    { key: "flowRate", label: "流速(m/s)", type: "number", step: "0.1" },
    { key: "rainfall", label: "降雨(mm)", type: "number", step: "1" },
    {
      key: "windForce",
      label: "风力(级)",
      type: "number",
      step: "1",
      min: "0",
      max: "12",
    },
    {
      key: "audienceDensity",
      label: "观众密度(人/㎡)",
      type: "number",
      step: "0.1",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-deep-blue">
          分时水文气象数据
        </h3>
        <button
          type="button"
          onClick={addSlot}
          className="inline-flex items-center gap-2 px-4 py-2 bg-wave-blue text-white rounded-lg hover:bg-ocean-blue transition-colors text-sm"
        >
          <Plus className="w-4 h-4" />
          添加时段
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-deep-blue/5">
              <th className="px-3 py-3 text-left text-sm font-semibold text-deep-blue border-b-2 border-deep-blue/10">
                #
              </th>
              {fields.map((field) => (
                <th
                  key={field.key}
                  className="px-3 py-3 text-left text-sm font-semibold text-deep-blue border-b-2 border-deep-blue/10 whitespace-nowrap"
                >
                  {field.label}
                </th>
              ))}
              <th className="px-3 py-3 text-center text-sm font-semibold text-deep-blue border-b-2 border-deep-blue/10">
                操作
              </th>
            </tr>
          </thead>
          <tbody>
            {timeSlots.map((slot, index) => (
              <tr
                key={slot.id}
                className="border-b border-gray-100 hover:bg-deep-blue/5 transition-colors"
              >
                <td className="px-3 py-2 text-sm text-stone-gray font-medium">
                  {index + 1}
                </td>
                {fields.map((field) => (
                  <td key={field.key} className="px-3 py-2">
                    <input
                      type={field.type}
                      value={
                        slot[
                          field.key as keyof Omit<TimeSlotData, "_quality">
                        ] as string | number
                      }
                      onChange={(e) => {
                        const val =
                          field.type === "number"
                            ? parseFloat(e.target.value) || 0
                            : e.target.value;
                        updateSlot(
                          slot.id,
                          field.key as keyof Omit<TimeSlotData, "_quality">,
                          val,
                        );
                      }}
                      step={field.step}
                      min={field.min}
                      max={field.max}
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all text-sm"
                    />
                  </td>
                ))}
                <td className="px-3 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => removeSlot(slot.id)}
                    disabled={timeSlots.length <= 1}
                    className="p-2 text-gray-400 hover:text-danger-red hover:bg-danger-red/10 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
