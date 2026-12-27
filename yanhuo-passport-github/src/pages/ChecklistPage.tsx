import { HardwareLab,DiagnosticRecords } from '../components/HardwareLab';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AccessoryKey, Checks, FunctionTestKey, PassportDetail, TestResult } from '../../shared/types';
import { useCatalog } from '../CatalogContext';
import { getPassport, updateChecks } from '../api';
import { InspectionProgress } from '../components/InspectionProgress';
import { MobileActionBar } from '../components/MobileActionBar';
import { ErrorState, LoadingState } from '../components/States';
import { cn, testResultLabel } from '../lib';

const RESULT_OPTIONS: Array<{ value: TestResult; label: string; icon: typeof CheckCircle2 }> = [
  { value: 'pass', label: '正常', icon: CheckCircle2 },
  { value: 'fail', label: '异常', icon: XCircle },
  { value: 'untested', label: '未测', icon: MinusCircle },
];

export function ChecklistPage() {
  const catalog = useCatalog();
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<PassportDetail | null>(null);
  const [checks, setChecks] = useState<Checks | null>(null);
  const [sellerNote, setSellerNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    getPassport(id)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setChecks(data.checks);
        setSellerNote(data.sellerNote);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : '护照加载失败');
      });
    return () => {
      active = false;
    };
  }, [id]);

  const counts = useMemo(() => {
    if (!checks) return { pass: 0, fail: 0, untested: 0, tested: 0 };
    const values = Object.values(checks.tests);
    const pass = values.filter((value) => value === 'pass').length;
    const fail = values.filter((value) => value === 'fail').length;
    const untested = values.filter((value) => value === 'untested').length;
    return { pass, fail, untested, tested: pass + fail };
  }, [checks]);

  if (!id) return null;
  if (error && !detail) {
    return (
      <div className="flow-page">
        <ErrorState message={error} />
      </div>
    );
  }
  if (!detail || !checks) {
    return (
      <div className="flow-page">
        <LoadingState label="正在读取验货档案…" />
      </div>
    );
  }
  if (detail.status === 'published') {
    return <Navigate to={`/inspect/${detail.id}/report`} replace />;
  }

  const setTest = (key: FunctionTestKey, result: TestResult) => {
    setChecks((current) =>
      current ? { ...current, tests: { ...current.tests, [key]: result } } : current,
    );
    setSavedNotice('');
  };

  const toggleAccessory = (key: AccessoryKey) => {
    setChecks((current) =>
      current
        ? { ...current, accessories: { ...current.accessories, [key]: !current.accessories[key] } }
        : current,
    );
    setSavedNotice('');
  };

  const setBattery = (value: string) => {
    setChecks((current) => {
      if (!current) return current;
      if (value === '') return { ...current, batterySource:undefined, batteryHealth: null };
      const number = Number(value);
      if (!Number.isFinite(number)) return current;
      return { ...current, batterySource:undefined, batteryHealth: Math.max(0, Math.min(100, Math.round(number))) };
    });
    setSavedNotice('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const updated = await updateChecks(detail.id, checks, sellerNote);
      setDetail(updated);
      setSavedNotice('已保存');
      navigate(`/inspect/${detail.id}/report`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flow-page checklist-page">
      <div className="flow-topline">
        <Link to={`/inspect/${detail.id}/capture`} className="back-link">
          <ArrowLeft size={16} />
          返回拍摄
        </Link>
        <span className="flow-topline-note">
          <ShieldAlert size={14} />
          卖家自测会单独标注，不冒充 AI 观察
        </span>
      </div>

      <InspectionProgress active={2} />

      <div className="flow-heading">
        <div>
          <p className="eyebrow">STEP 03 / SELF CHECK</p>
          <h1>
            功能和配件，
            <br />
            也交代清楚。
          </h1>
        </div>
        <p className="flow-heading-note">
          视频只能说明看得见的外观。电池、摄像头、充电这些功能，
          由你逐项自测并留下结果。买家会看到“卖家自测”的来源标签。
        </p>
      </div>

      <form id="checklist-form" className="flow-grid" onSubmit={handleSave}>
        <div className="flow-main">
          <Link className="btn btn-secondary btn-sm" to={'/inspect/'+detail.id+'/handoff#tests'}>让待验手机扫码自测（请在填写前切换）</Link>
          <HardwareLab checks={checks} update={patch=>setChecks(c=>c&&({...c,...patch}))}/>
          <DiagnosticRecords checks={checks} update={patch=>setChecks(c=>c&&({...c,...patch}))}/>
          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">1</span>
                <h2>功能自测</h2>
              </div>
              <span className="form-section-hint">
                {counts.tested}/{catalog.functionTests.length} 项已测
              </span>
            </div>
            <div className="test-list">
              {catalog.functionTests.map((test) => {
                const result = checks.tests[test.key];
                return (
                  <div className={cn('test-row', `test-row-${result}`)} key={test.key}>
                    <div className="test-row-copy">
                      <strong>{test.label}</strong>
                      <span>{test.hint}</span>
                    </div>
                    <div className="segmented" role="group" aria-label={`${test.label} 结果`}>
                      {RESULT_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        const selected = result === option.value;
                        return (
                          <button
                            type="button"
                            key={option.value}
                            className={cn('segmented-item', selected && 'is-selected', `segmented-${option.value}`)}
                            aria-pressed={selected}
                            onClick={() => setTest(test.key, option.value)}
                          >
                            <Icon size={15} />
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">2</span>
                <h2>电池健康</h2>
              </div>
              <span className="form-section-hint">设置 → 电池 → 电池健康</span>
            </div>
            {(checks.cycles!=null || checks.batterySource) && <p>卖家录入 · {checks.batterySource??'手填'} · 循环次数 {checks.cycles??'未知'}</p>}
            <div className="battery-row">
              <div className="battery-visual">
                <BatteryCharging size={30} />
              </div>
              <label className="battery-input">
                <span>最大容量</span>
                <div>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={checks.batteryHealth ?? ''}
                    onChange={(event) => setBattery(event.target.value)}
                    placeholder="89"
                    aria-label="电池健康最大容量"
                  />
                  <span>%</span>
                </div>
              </label>
              <p className="battery-note">
                没有提供会写进“未覆盖项”，价格也会按 90% 估算。截图与数值都会标注为卖家提供。
              </p>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">3</span>
                <h2>随附配件</h2>
              </div>
              <span className="form-section-hint">只勾选实际随附</span>
            </div>
            <div className="accessory-grid">
              {catalog.accessories.map((accessory) => {
                const checked = checks.accessories[accessory.key];
                return (
                  <button
                    type="button"
                    key={accessory.key}
                    className={cn('accessory-item', checked && 'is-checked')}
                    aria-pressed={checked}
                    onClick={() => toggleAccessory(accessory.key)}
                  >
                    <span className="accessory-check">
                      {checked ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    </span>
                    <span>{accessory.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">4</span>
                <h2>卖家说明</h2>
              </div>
              <span className="form-section-hint">最多 1000 字</span>
            </div>
            <label className="text-field">
              <span>想让买家知道的使用情况</span>
              <textarea
                value={sellerNote}
                onChange={(event) => {
                  setSellerNote(event.target.value);
                  setSavedNotice('');
                }}
                rows={5}
                maxLength={1000}
                placeholder="例如：自用备用机，屏幕右下有细划痕，功能正常，可当面验货。"
              />
            </label>
          </section>

          {error && <p className="form-error">{error}</p>}
        </div>

        <aside className="flow-aside">
          <div className="summary-card summary-card-sticky">
            <div className="summary-card-top">
              <span className="eyebrow">REPORT PREVIEW</span>
              <span className="summary-card-mark summary-card-mark-green">
                <ClipboardCheck size={18} />
              </span>
            </div>
            <h3>这些结果会怎么进报告</h3>
            <div className="check-summary">
              <div>
                <span>
                  <CheckCircle2 size={15} />
                  正常
                </span>
                <strong>{counts.pass}</strong>
              </div>
              <div>
                <span>
                  <XCircle size={15} />
                  异常
                </span>
                <strong>{counts.fail}</strong>
              </div>
              <div>
                <span>
                  <MinusCircle size={15} />
                  未测
                </span>
                <strong>{counts.untested}</strong>
              </div>
            </div>
            <div className="summary-divider" />
            <ul className="plain-list">
              <li>
                <span className="source-dot source-dot-seller" />
                功能结果标注为“卖家自测”
              </li>
              <li>
                <span className="source-dot source-dot-info" />
                未测项会进入“未覆盖与边界”
              </li>
              <li>
                <span className="source-dot source-dot-ai" />
                AI 只补充可见外观观察
              </li>
            </ul>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
              {saving ? '正在保存…' : '保存并生成报告'}
              {!saving && <ArrowRight size={18} />}
            </button>
            {savedNotice && (
              <p className="form-success">
                <ShieldCheck size={14} />
                {savedNotice}
              </p>
            )}
            <p className="summary-fineprint">
              发布前可以回来修改。发布后，证据与结论将不可更改。
            </p>
          </div>
          <div className="aside-tip">
            <Sparkles size={17} />
            <p>如果有你看得到的瑕疵，下一步还可以在报告预览里补充“卖家自述瑕疵”。</p>
          </div>
        </aside>
      </form>

      <div className="step-footnote">
        <Link to={`/inspect/${detail.id}/capture`} className="text-link">
          <ArrowLeft size={15} />
          返回补拍
        </Link>
        <span>{testResultLabel('untested')}项不会被视为“正常”。</span>
      </div>

      <MobileActionBar
        label="卖家自测"
        value={`${counts.tested}/${catalog.functionTests.length} 项已测 · ${counts.untested} 项未测`}
      >
        <button
          type="submit"
          form="checklist-form"
          className="btn btn-primary btn-lg"
          disabled={saving}
        >
          {saving ? '正在保存…' : '保存并生成报告'}
          {!saving && <ArrowRight size={18} />}
        </button>
      </MobileActionBar>
    </div>
  );
}
