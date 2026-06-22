import type {
  ChannelParams,
  PersonnelParams,
  AudienceParams,
} from "../../types";

interface ChannelFormProps {
  params: ChannelParams;
  onChange: (params: ChannelParams) => void;
}

export function ChannelForm({ params, onChange }: ChannelFormProps) {
  const update = (field: keyof ChannelParams, value: number | boolean) => {
    onChange({ ...params, [field]: value });
  };

  const fields = [
    { key: "channelWidth", label: "航道宽度", unit: "米", step: "1" },
    { key: "channelDepth", label: "航道水深", unit: "米", step: "0.1" },
    { key: "boatLength", label: "龙舟长度", unit: "米", step: "0.1" },
    { key: "boatWidth", label: "龙舟宽度", unit: "米", step: "0.1" },
    { key: "boatDraft", label: "龙舟吃水深", unit: "米", step: "0.1" },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-deep-blue">航道与龙舟参数</h3>
      <div className="grid grid-cols-2 gap-4">
        {fields.map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-stone-gray mb-1.5">
              {field.label} ({field.unit})
            </label>
            <div className="relative">
              <input
                type="number"
                value={params[field.key as keyof ChannelParams] as number}
                onChange={(e) =>
                  update(
                    field.key as keyof ChannelParams,
                    parseFloat(e.target.value) || 0,
                  )
                }
                step={field.step}
                min="0"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all pr-10"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                {field.unit}
              </span>
            </div>
          </div>
        ))}
        <div className="col-span-2">
          <label className="flex items-center gap-3 cursor-pointer group">
            <div className="relative">
              <input
                type="checkbox"
                checked={params.isOldCedar}
                onChange={(e) => update("isOldCedar", e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 rounded-full peer-checked:bg-wave-blue transition-colors" />
              <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
            </div>
            <div>
              <span className="text-sm font-medium text-stone-gray group-hover:text-deep-blue transition-colors">
                老杉木龙舟
              </span>
              <p className="text-xs text-gray-400">
                吃水深需额外增加0.3米安全余量
              </p>
            </div>
          </label>
        </div>
      </div>
    </div>
  );
}

interface PersonnelFormProps {
  params: PersonnelParams;
  onChange: (params: PersonnelParams) => void;
}

export function PersonnelForm({ params, onChange }: PersonnelFormProps) {
  const update = (field: keyof PersonnelParams, value: number) => {
    onChange({ ...params, [field]: value });
  };

  const fields = [
    { key: "totalParticipants", label: "参赛总人数", unit: "人" },
    { key: "boatCount", label: "龙舟数量", unit: "艘" },
    { key: "rescueBoats", label: "救援船数量", unit: "艘" },
    { key: "channelLength", label: "航道长度", unit: "米" },
    { key: "safetyOfficers", label: "现有安全员", unit: "人" },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-deep-blue">人员与救援配置</h3>
      <div className="grid grid-cols-2 gap-4">
        {fields.map((field) => (
          <div key={field.key}>
            <label className="block text-sm font-medium text-stone-gray mb-1.5">
              {field.label}
            </label>
            <div className="relative">
              <input
                type="number"
                value={params[field.key as keyof PersonnelParams]}
                onChange={(e) =>
                  update(
                    field.key as keyof PersonnelParams,
                    parseInt(e.target.value) || 0,
                  )
                }
                min="0"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all pr-10"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                {field.unit}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface AudienceFormProps {
  params: AudienceParams;
  onChange: (params: AudienceParams) => void;
}

export function AudienceForm({ params, onChange }: AudienceFormProps) {
  const update = (
    field: keyof AudienceParams,
    value: number | string[] | number[],
  ) => {
    onChange({ ...params, [field]: value });
  };

  const updateChildLocation = (index: number, value: string) => {
    const newLocations = [...params.childAreaLocations];
    newLocations[index] = value;
    update("childAreaLocations", newLocations);
  };

  const addChildLocation = () => {
    if (params.childAreaLocations.length < params.childAreaCount) {
      update("childAreaLocations", [...params.childAreaLocations, ""]);
    }
  };

  const removeChildLocation = (index: number) => {
    const newLocations = params.childAreaLocations.filter(
      (_, i) => i !== index,
    );
    update("childAreaLocations", newLocations);
  };

  const updateElderlyLocation = (index: number, value: string) => {
    const current = params.elderlyPassageLocations || [];
    const newLocations = [...current];
    newLocations[index] = value;
    update("elderlyPassageLocations", newLocations);
  };

  const addElderlyLocation = () => {
    const current = params.elderlyPassageLocations || [];
    if (current.length < params.elderlyPassageCount) {
      update("elderlyPassageLocations", [...current, ""]);
    }
  };

  const removeElderlyLocation = (index: number) => {
    const current = params.elderlyPassageLocations || [];
    const newLocations = current.filter((_, i) => i !== index);
    update("elderlyPassageLocations", newLocations);
  };

  const elderlyPassageCount = params.elderlyPassageCount ?? 0;
  const elderlyPassageLocations = params.elderlyPassageLocations ?? [];

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-deep-blue">观众分布参数</h3>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-stone-gray mb-1.5">
            儿童围观区数量
          </label>
          <input
            type="number"
            value={params.childAreaCount}
            onChange={(e) => {
              const count = parseInt(e.target.value) || 0;
              update("childAreaCount", count);
              const locations = params.childAreaLocations.slice(0, count);
              while (locations.length < count) {
                locations.push("");
              }
              update("childAreaLocations", locations);
            }}
            min="0"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-gray mb-1.5">
            老人通道数量
          </label>
          <input
            type="number"
            value={elderlyPassageCount}
            onChange={(e) => {
              const count = parseInt(e.target.value) || 0;
              update("elderlyPassageCount", count);
              const locations = elderlyPassageLocations.slice(0, count);
              while (locations.length < count) {
                locations.push("");
              }
              update("elderlyPassageLocations", locations);
            }}
            min="0"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-gray mb-1.5">
            靠岸点数量
          </label>
          <input
            type="number"
            value={params.dockingPoints}
            onChange={(e) =>
              update("dockingPoints", parseInt(e.target.value) || 0)
            }
            min="0"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-stone-gray mb-1.5">
            最大观众密度 (人/㎡)
          </label>
          <input
            type="number"
            value={params.maxDensity}
            onChange={(e) =>
              update("maxDensity", parseFloat(e.target.value) || 0)
            }
            step="0.1"
            min="0"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all"
          />
        </div>
      </div>

      {params.childAreaCount > 0 && (
        <div className="space-y-3 mt-4 p-4 bg-safety-green/5 rounded-xl border border-safety-green/10">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-medium text-deep-blue">
              👶 儿童围观区位置
            </label>
            <button
              type="button"
              onClick={addChildLocation}
              disabled={
                params.childAreaLocations.length >= params.childAreaCount
              }
              className="text-xs text-wave-blue hover:text-ocean-blue disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + 添加位置
            </button>
          </div>
          <div className="space-y-2">
            {params.childAreaLocations.map((loc, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-16">
                  区域 {index + 1}
                </span>
                <input
                  type="text"
                  value={loc}
                  onChange={(e) => updateChildLocation(index, e.target.value)}
                  placeholder="如：上游观礼台右侧"
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeChildLocation(index)}
                  className="p-2 text-gray-400 hover:text-danger-red rounded-lg transition-colors"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {elderlyPassageCount > 0 && (
        <div className="space-y-3 mt-4 p-4 bg-wave-blue/5 rounded-xl border border-wave-blue/10">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-medium text-deep-blue">
              👴 老人通道位置
            </label>
            <button
              type="button"
              onClick={addElderlyLocation}
              disabled={elderlyPassageLocations.length >= elderlyPassageCount}
              className="text-xs text-wave-blue hover:text-ocean-blue disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + 添加通道
            </button>
          </div>
          <div className="space-y-2">
            {elderlyPassageLocations.map((loc, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-16">
                  通道 {index + 1}
                </span>
                <input
                  type="text"
                  value={loc}
                  onChange={(e) => updateElderlyLocation(index, e.target.value)}
                  placeholder="如：北岸观景区主通道"
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-wave-blue/50 focus:border-wave-blue outline-none transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeElderlyLocation(index)}
                  className="p-2 text-gray-400 hover:text-danger-red rounded-lg transition-colors"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
