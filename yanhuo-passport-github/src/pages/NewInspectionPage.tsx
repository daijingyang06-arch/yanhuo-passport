import { DeviceScan } from '../components/InspectionAssist';
import type { Checks } from '../../shared/types';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Clock3,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useCatalog } from '../CatalogContext';
import { createPassport } from '../api';
import { InspectionProgress } from '../components/InspectionProgress';
import { MobileActionBar } from '../components/MobileActionBar';
import { cn, formatCNY } from '../lib';

export function NewInspectionPage() {
  const catalog = useCatalog();
  const navigate = useNavigate();
  const [modelId, setModelId] = useState(catalog.models[0]?.id ?? 'iphone-13');
  const [storage, setStorage] = useState(catalog.models[0]?.storages[0]?.label ?? '128GB');
  const [color, setColor] = useState(catalog.models[0]?.colors[0] ?? '');
  const [sellerName, setSellerName] = useState(() => {
    try {
      return localStorage.getItem('yh_seller_name') ?? '';
    } catch {
      return '';
    }
  });
  const [initial,setInitial]=useState<Partial<Checks>>();
  const [handoff,setHandoff]=useState(()=>window.matchMedia('(pointer:fine)').matches);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const model = useMemo(
    () => catalog.models.find((item) => item.id === modelId) ?? catalog.models[0],
    [catalog.models, modelId],
  );

  useEffect(() => {
    if (!model) return;
    if (!model.storages.some((item) => item.label === storage)) {
      setStorage(model.storages[0]?.label ?? '');
    }
    if (!model.colors.includes(color)) {
      setColor(model.colors[0] ?? '');
    }
  }, [model, storage, color]);

  const storageSpec = model?.storages.find((item) => item.label === storage);
  const startPrice = model?.storages[0]?.basePrice;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!model) return;
    if (!sellerName.trim()) {
      setError('先填一个卖家昵称，买家会在护照里看到它。');
      window.requestAnimationFrame(() => {
        const input = document.getElementById('seller-name-input');
        input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (input as HTMLInputElement | null)?.focus();
      });
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const detail = await createPassport({
        initial,
        modelId: model.id,
        storage,
        color,
        sellerName: sellerName.trim(),
      });
      try {
        localStorage.setItem('yh_seller_name', sellerName.trim());
      } catch {
        // Ignore storage restrictions.
      }
      navigate('/inspect/'+detail.id+'/'+(handoff?'handoff':'capture'),{replace:true});
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '创建验货失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (!model) return null;

  return (
    <div className="flow-page new-page">
      <div className="flow-topline">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          返回首页
        </Link>
        <span className="flow-topline-note">
          <Lock size={14} />
          无需登录 · 不接入交易与支付
        </span>
      </div>

      <InspectionProgress active={0} />

      <div className="flow-heading">
        <div>
          <p className="eyebrow">STEP 01 / CHOOSE</p>
          <h1>
            先选一台手机，
            <br />
            然后我们带你拍。
          </h1>
        </div>
        <p className="flow-heading-note">
          当前支持 iPhone、Redmi 和 Xiaomi。每个机型都有独立的价格样本，
          拍摄与功能自测流程通用；你能得到的不是一句“成色不错”，而是一份具体的观察记录。
        </p>
      </div>

      <form id="new-passport-form" className="flow-grid" onSubmit={handleSubmit}>
        <div className="flow-main">
          <DeviceScan apply={(scan,source)=>{
            if(source.startsWith('USB'))setHandoff(true);
            const norm=(v:string)=>v.toLowerCase().replace(/\s/g,'').replace(/^apple/,'').replace('小米','xiaomi').replace('红米','redmi');
            const match=catalog.models.find(m=>norm(m.name)===norm(scan.model??''));
            const selected=match??model;
            if(match) setModelId(match.id);
            const size=selected.storages.find(s=>norm(s.label)===norm(scan.storage??''));
            if(size) setStorage(size.label);
            if(scan.batteryHealth!=null || scan.cycles!=null) setInitial({batteryHealth:scan.batteryHealth??null,cycles:scan.cycles??null,batterySource:source});
            return [match?'已填入机型':'请手动核对机型',size?'已填入容量':'请核对容量','请确认颜色'].join(' · ');
          }}/>
          <section className="form-section assist">
            <strong>用哪台设备拍摄？</strong>
            <label><input type="radio" name="capture-device" checked={handoff} onChange={()=>setHandoff(true)}/> 另一台手机扫码拍摄</label>
            <label><input type="radio" name="capture-device" checked={!handoff} onChange={()=>setHandoff(false)}/> 当前设备拍摄</label>
            <small>待验手机或电脑上建议选择扫码拍摄。USB 信息和录像会保存在同一份草稿。</small>
          </section>
          {initial && <p>电池录入 · {initial.batterySource} · 健康 {initial.batteryHealth==null?'未知':initial.batteryHealth+'%'} · 循环 {initial.cycles??'未知'} <button type="button" className="btn btn-secondary btn-sm" onClick={()=>setInitial(undefined)}>清除</button></p>}
          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">1</span>
                <h2>机型</h2>
              </div>
              <span className="form-section-hint">根据你手里的手机选择</span>
            </div>
            <div className="model-grid" role="radiogroup" aria-label="选择机型">
              {catalog.models.map((item) => {
                const selected = item.id === model.id;
                return (
                  <button
                    type="button"
                    key={item.id}
                    role="radio"
                    aria-checked={selected}
                    className={cn('model-card', selected && 'is-selected')}
                    onClick={() => setModelId(item.id)}
                  >
                    <span className="model-card-art" aria-hidden="true">
                      <span className="model-card-phone">
                        <span />
                      </span>
                    </span>
                    <span className="model-card-copy">
                      <small>{item.year} 年发布</small>
                      <strong>{item.name}</strong>
                      <span>{formatCNY(item.storages[0]?.basePrice ?? null)} 起</span>
                    </span>
                    {selected && (
                      <span className="model-card-check">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">2</span>
                <h2>版本与颜色</h2>
              </div>
              <span className="form-section-hint">选择实际版本</span>
            </div>
            <div className="field-label">版本</div>
            <div className="chip-row" role="radiogroup" aria-label="选择版本">
              {model.storages.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  role="radio"
                  aria-checked={storage === item.label}
                  className={cn('choice-chip', storage === item.label && 'is-selected')}
                  onClick={() => setStorage(item.label)}
                >
                  <strong>{item.label}</strong>
                  <small>{formatCNY(item.basePrice)} 起</small>
                </button>
              ))}
            </div>
            <div className="field-label field-label-spaced">颜色</div>
            <div className="chip-row chip-row-wrap" role="radiogroup" aria-label="选择颜色">
              {model.colors.map((item) => (
                <button
                  type="button"
                  key={item}
                  role="radio"
                  aria-checked={color === item}
                  className={cn('choice-chip choice-chip-small', color === item && 'is-selected')}
                  onClick={() => setColor(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <div>
                <span className="form-section-index">3</span>
                <h2>卖家昵称</h2>
              </div>
              <span className="form-section-hint">会显示在护照里</span>
            </div>
            <label className="text-field">
              <span>怎么称呼你</span>
              <input
                id="seller-name-input"
                type="text"
                value={sellerName}
                onChange={(event) => setSellerName(event.target.value)}
                placeholder="例如：小林"
                maxLength={24}
              />
            </label>
            <p className="field-help">
              不需要手机号或实名信息。我们只记录你留的昵称。
            </p>
            {error && <p className="form-error">{error}</p>}
          </section>
        </div>

        <aside className="flow-aside">
          <div className="summary-card">
            <div className="summary-card-top">
              <span className="eyebrow">YOUR PASSPORT</span>
              <span className="summary-card-mark">
                <ShieldCheck size={18} />
              </span>
            </div>
            <h3>{model.name}</h3>
            <p className="summary-card-sub">
              {storage} · {color || '未选颜色'}
            </p>
            <div className="summary-divider" />
            <dl className="summary-list">
              <div>
                <dt>
                  <Camera size={15} />
                  拍摄
                </dt>
                <dd>7 个角度 · 每段 5 秒</dd>
              </div>
              <div>
                <dt>
                  <Sparkles size={15} />
                  报告
                </dt>
                <dd>证据 + 卖家自测 + 未覆盖项</dd>
              </div>
              <div>
                <dt>
                  <Clock3 size={15} />
                  预计
                </dt>
                <dd>4–6 分钟</dd>
              </div>
            </dl>
            <div className="summary-price">
              <span>同版本参考起步</span>
              <strong>{formatCNY(storageSpec?.basePrice ?? startPrice ?? null)}</strong>
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
              {submitting ? '正在创建…' : handoff?'生成拍摄二维码':'开始拍摄'}
              {!submitting && <ArrowRight size={18} />}
            </button>
            <p className="summary-fineprint">
              创建后先拍摄，再确认功能与配件，最后生成并发布护照。发布后不可修改。
            </p>
          </div>
          <div className="aside-tip">
            <Smartphone size={17} />
            <p>
              手机端建议直接使用浏览器摄像头；桌面端推荐 Chrome / Edge。
              摄像头需要 localhost 或 HTTPS 环境。
            </p>
          </div>
        </aside>
      </form>

      <MobileActionBar
        label="约 4–6 分钟 · 7 段拍摄"
        value={`${model.name} · ${storage} · ${color || '未选颜色'}`}
      >
        <button
          type="submit"
          form="new-passport-form"
          className="btn btn-primary btn-lg"
          disabled={submitting}
        >
          {submitting ? '正在创建…' : handoff?'生成拍摄二维码':'开始拍摄'}
          {!submitting && <ArrowRight size={18} />}
        </button>
      </MobileActionBar>
    </div>
  );
}
