import { Alert, Button, Input, Modal, Select, Spin } from "antd";
import { LuCircleAlert, LuCircleCheck, LuClock, LuScanLine, LuSearch, LuUserPlus } from "react-icons/lu";
import PageHeader from "../../../components/common/page/PageHeader";
import StatusPill from "../../../components/common/status/StatusPill";
import WalkInModal from "../../../components/spct/WalkInModal";
import { useCheckInStationHook, type ICheckInResult } from "../../../hook/spct/checkin.station.hook";
import * as checkin from "../../../styles/checkin/checkin.css";
import * as cms from "../../../styles/cms/cms.css";
import { card } from "../../../styles/common/surface.css";
import * as styles from "../../../styles/spct/staff.css";
import { formatClock, nameInitials } from "../../../utils/format.utils";
import { ATTENDEE_STATUS } from "../../../utils/spct.format.utils";

const ResultPanel = ({ result }: { result: ICheckInResult }) => {
  if (result.kind === "refused") {
    return (
      <div className={styles.result.refused} role="alert">
        <span className={styles.resultHead.refused}>
          <LuCircleAlert aria-hidden /> Not admitted
        </span>
        {result.name && <p className={styles.resultName}>{result.name}</p>}
        <span className={styles.resultMeta}>{result.message}</span>
      </div>
    );
  }
  const admitted = result.kind === "admitted";
  return (
    <div className={admitted ? styles.result.admitted : styles.result.already} role="status">
      <span className={admitted ? styles.resultHead.admitted : styles.resultHead.already}>
        {admitted ? <LuCircleCheck aria-hidden /> : <LuClock aria-hidden />}
        {admitted ? "Admitted" : "Already checked in"}
      </span>
      <p className={styles.resultName}>{result.name}</p>
      <span className={styles.resultMeta}>
        Batch {result.batch} ·{" "}
        {admitted
          ? `${formatClock(result.arrivedAt)}${result.station ? `, ${result.station}` : ""}`
          : `Already checked in at ${formatClock(result.arrivedAt)}, ${result.station}`}
      </span>
    </div>
  );
};

/** Check-in · Station: scan a pass, or find someone by name after checking their ID. */
const CheckInStation = () => {
  const h = useCheckInStationHook();

  return (
    <>
      <PageHeader
        subtitle={h.stationLabel ? `This desk: ${h.stationLabel}` : "Choose this desk's station to start"}
        actions={
          <>
            <Select
              placeholder="Choose station"
              aria-label="Station"
              loading={h.stationsLoading}
              value={h.stationId}
              onChange={h.chooseStation}
              options={h.stations.map((s) => ({ value: s.id, label: s.label }))}
              style={{ width: 220 }}
            />
            {h.canWalkIn && (
              <Button icon={<LuUserPlus />} onClick={h.openWalkIn} disabled={!h.stationId}>
                Walk-in
              </Button>
            )}
          </>
        }
      />

      {h.stationsError && <Alert type="error" showIcon message={h.stationsError} style={{ marginBottom: 16 }} />}

      <div className={styles.station}>
        <div className={cms.stack}>
          <section className={card} aria-labelledby="scan-title">
            <div className={cms.cardHead}>
              <h2 id="scan-title" className={cms.cardTitle}>
                Scan a pass
              </h2>
              {h.isChecking && <Spin size="small" />}
            </div>
            <div className={styles.scanBody}>
              <Input
                ref={h.scanRef}
                size="large"
                className={styles.scanInput}
                prefix={<LuScanLine aria-hidden />}
                placeholder={h.stationId ? "Scan the QR (or paste its code and press Enter)" : "Choose a station first"}
                aria-label="Pass QR code"
                autoComplete="off"
                spellCheck={false}
                disabled={!h.stationId}
                value={h.scanInput}
                onChange={(e) => h.setScanInput(e.target.value)}
                onPressEnter={(e) => h.scan(e.currentTarget.value)}
              />
              {h.result ? (
                <ResultPanel result={h.result} />
              ) : (
                <span className={cms.hint}>The result of each scan shows here. The box stays ready for the next one.</span>
              )}
            </div>
          </section>
        </div>

        <section className={card} aria-labelledby="find-title">
          <div className={cms.cardHead}>
            <h2 id="find-title" className={cms.cardTitle}>
              Find by name
            </h2>
            {h.isSearching && <Spin size="small" />}
          </div>
          <div className={styles.scanBody}>
            <Input
              allowClear
              prefix={<LuSearch aria-hidden />}
              placeholder="Name or reference"
              aria-label="Find by name or reference"
              value={h.nameInput}
              onChange={(e) => h.setNameInput(e.target.value)}
            />
            {h.searchError && <Alert type="error" showIcon message={h.searchError} />}
            {h.hasQuery && h.matches.length > 0 && (
              <ul className={styles.matchList} aria-label="Matches">
                {h.matches.map((p) => (
                  <li key={p.id} className={styles.matchRow}>
                    <span className={checkin.avatar} aria-hidden>
                      {nameInitials(p.name)}
                    </span>
                    <span className={checkin.listText}>
                      <strong>{p.name}</strong>
                      <span className={checkin.listMeta}>
                        Batch {p.batch}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </span>
                    </span>
                    {p.arrivedAt ? (
                      <StatusPill tone="solidSuccess">In · {formatClock(p.arrivedAt)}</StatusPill>
                    ) : p.status && p.status !== "active" ? (
                      <StatusPill tone={ATTENDEE_STATUS[p.status].tone}>{ATTENDEE_STATUS[p.status].label}</StatusPill>
                    ) : (
                      <Button type="primary" size="small" disabled={!h.stationId} onClick={() => h.askConfirm(p)}>
                        Check in
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {h.hasQuery && !h.isSearching && !h.searchError && h.matches.length === 0 && (
              <span className={cms.muted}>No one matches that. Try the last name only, or register them as a walk-in.</span>
            )}
            <span className={cms.hint}>For someone without their pass. Check a photo ID before admitting.</span>
          </div>
        </section>
      </div>

      <Modal
        open={!!h.confirming}
        title="Check their ID"
        okText="ID checked — admit"
        onOk={h.confirmAdmit}
        onCancel={h.cancelConfirm}
        styles={{ content: h.themeVars }}
        width={440}
      >
        {h.confirming && (
          <p>
            Admit <strong>{h.confirming.name}</strong>, batch {h.confirming.batch}
            {h.confirming.reference ? ` (${h.confirming.reference})` : ""}? Only continue if their photo ID matches.
          </p>
        )}
      </Modal>

      <WalkInModal
        open={h.walkInOpen}
        stationId={h.stationId}
        onClose={h.closeWalkIn}
        onAdmitted={h.showWalkInAdmitted}
      />
    </>
  );
};

export default CheckInStation;
