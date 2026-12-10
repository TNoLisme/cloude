import { useState } from "react";
import { Alert, Select } from "antd";
import { MakerCheckerWorkspace } from "../features/approvals/v1/MakerCheckerWorkspace";
import { createApiClient } from "../shared/api/client";
import {
  p2Actors,
  p2Scenarios,
  selectP2Actor,
  selectP2Scenario,
} from "./maker-checker-handlers";
export { prepareMakerCheckerPreview } from "./maker-checker-handlers";
export function MakerCheckerPreview() {
  const [actor, setActor] = useState(p2Actors[0]);
  const [client] = useState(() => createApiClient({ baseUrl: "/api/v1" }));
  return (
    <main className="staff-workspace staff-preview" style={{ padding: 24 }}>
      <Alert
        type="warning"
        message="P2 UI/mock v1 — dữ liệu tổng hợp. Không chứng minh quyền, cookie, ledger hoặc audit BE. OTP mẫu: 123456; user đích QA: 4002; customer QA: 2001."
      />
      <label>
        Actor QA
        <Select
          aria-label="Actor QA"
          value={actor.userId}
          onChange={(id) => {
            const next = p2Actors.find((x) => x.userId === id)!;
            client.invalidate();
            selectP2Actor(next);
            setActor(next);
          }}
          options={p2Actors.map((x) => ({
            value: x.userId,
            label: x.displayName,
          }))}
          style={{ minWidth: 290 }}
        />
      </label>
      <label>
        Kịch bản lần ghi tiếp
        <Select
          aria-label="Kịch bản lần ghi tiếp"
          defaultValue="normal"
          onChange={selectP2Scenario}
          options={p2Scenarios.map((value) => ({ value, label: value }))}
          style={{ minWidth: 180 }}
        />
      </label>
      <MakerCheckerWorkspace
        key={actor.userId}
        actor={actor}
        client={client}
        csrfToken="p2-csrf"
      />
    </main>
  );
}
