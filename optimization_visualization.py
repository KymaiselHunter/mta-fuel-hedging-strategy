"""Visual exploration of Thiha's validated historical benchmark (no re-optimization)."""
from pathlib import Path
import hashlib
import json
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
from matplotlib.ticker import PercentFormatter, StrMethodFormatter

POLICIES = [
    ('cost_unhedged', 'Unhedged', '#4776B4', 'unhedged_feasible'),
    ('cost_reported', 'Reported coverage', '#C27835', 'reported_feasible'),
    ('cost_constant_50', 'Constant 50%', '#718096', 'constant_50_feasible'),
    ('cost_optimized', 'Perfect foresight', '#008775', None),
]
NOTE = ('Perfect-foresight historical benchmark · Equal weight per month\n'
        'Modeled USD/gallon; not achievable savings or total dollar costs.')


def validate_results(frame):
    """Reject stale, incomplete or inconsistent result tables before drawing charts."""
    frame = frame.copy()
    numeric = ['lead_months','market_price_usd_per_gallon','hedge_price_usd_per_gallon',
               'reported_coverage','optimized_coverage','lower_bound','upper_bound',
               'cost_unhedged','cost_reported','cost_constant_50','cost_optimized',
               'reported_minus_optimized']
    flags = ['check_lower_bound','check_upper_bound','unhedged_feasible','reported_feasible','constant_50_feasible']
    required = set(numeric+flags+['fuel_month','reporting_month','decision_rule'])
    missing = required-set(frame.columns)
    if missing: raise ValueError(f'Missing result columns: {sorted(missing)}')
    if frame.empty or frame[list(required)].isna().any().any():
        raise ValueError('Results are empty or contain missing values.')
    for col in ['fuel_month','reporting_month']:
        frame[col] = pd.to_datetime(frame[col],errors='raise')
        if not frame[col].dt.is_month_start.all(): raise ValueError(f'{col} must use month-start dates.')
    if frame.fuel_month.duplicated().any(): raise ValueError('Duplicate fuel months would distort averages.')
    for col in numeric:
        frame[col] = pd.to_numeric(frame[col],errors='raise')
        if not np.isfinite(frame[col]).all(): raise ValueError(f'Non-finite {col}.')
    for col in flags:
        values=frame[col].astype(str).str.lower()
        if not values.isin(['true','false']).all(): raise ValueError(f'Invalid boolean flags in {col}.')
        frame[col]=values.eq('true')
    s,k=frame.market_price_usd_per_gallon,frame.hedge_price_usd_per_gallon
    lo,hi=frame.lower_bound,frame.upper_bound
    if not ((s>0)&(k>0)&(lo>=0)&(hi<=1)&(lo<=hi)).all(): raise ValueError('Invalid prices or bounds.')
    if not frame.reported_coverage.between(0,1).all(): raise ValueError('Invalid reported coverage.')
    def close(actual,expected,label):
        if not np.allclose(actual,expected,rtol=0,atol=1e-10): raise ValueError(f'Inconsistent {label}.')
    expected=np.where(k<s,hi,lo)
    close(frame.optimized_coverage,expected,'optimized coverage')
    for field,h in [('cost_unhedged',0),('cost_reported',frame.reported_coverage),('cost_constant_50',.5),('cost_optimized',expected)]:
        close(frame[field],s+h*(k-s),field)
    close(frame.reported_minus_optimized,frame.cost_reported-frame.cost_optimized,'modeled gap')
    lead=(frame.fuel_month.dt.year-frame.reporting_month.dt.year)*12+frame.fuel_month.dt.month-frame.reporting_month.dt.month
    close(frame.lead_months,lead,'reporting lead')
    if not (lead>0).all(): raise ValueError('Reports must precede fuel months.')
    for col,h in [('unhedged_feasible',0),('reported_feasible',frame.reported_coverage),('constant_50_feasible',.5)]:
        if not np.array_equal(frame[col],(h>=lo)&(h<=hi)): raise ValueError(f'Inconsistent {col}.')
    if not frame.check_lower_bound.all() or not frame.check_upper_bound.all():
        raise ValueError('Optimization bound checks did not pass.')
    frame=frame.sort_values('fuel_month').reset_index(drop=True)
    months=pd.date_range(frame.fuel_month.min(),frame.fuel_month.max(),freq='MS')
    if frame.fuel_month.tolist()!=list(months): raise ValueError('Missing fuel months; review before plotting.')
    return frame


def load_results(project_dir):
    """Use regenerated results when present; otherwise use the verified submission."""
    project=Path(project_dir)
    generated=project/'data'/'optimization_monthly_results.csv'
    archive=project/'contributions'/'thiha'/'2026-12-07'
    source=generated if generated.is_file() else archive/'optimization_monthly_results.csv'
    if not source.is_file(): raise FileNotFoundError('Run the main notebook or restore Thiha\'s archived results.')
    if source.parent==archive:
        manifest=json.loads((archive/'manifest.json').read_text(encoding='utf-8'))
        expected=next(f['sha256'] for f in manifest['files'] if f['file']==source.name)
        if hashlib.sha256(source.read_bytes()).hexdigest()!=expected:
            raise ValueError('The archived submission has changed; its hash does not match.')
    return validate_results(pd.read_csv(source)), source


def select_period(frame,year=None):
    selected=frame.copy() if year is None else frame.loc[frame.fuel_month.dt.year.eq(int(year))].copy()
    if selected.empty: raise ValueError('No observations in the selected period.')
    return selected


def summarize(frame,year=None):
    d=select_period(frame,year)
    return pd.DataFrame([{
        'Coverage choice':label,
        'Mean modeled USD/gallon':d[col].mean(),
        'Months outside bounds':int((~d[feasible]).sum()) if feasible else 0,
        'Months':len(d),
    } for col,label,_,feasible in POLICIES]).set_index('Coverage choice')


def style_axes(ax):
    ax.set_facecolor('white')
    ax.spines[['top','right']].set_visible(False)
    ax.spines[['bottom','left']].set_color('#DCE3E9')
    ax.tick_params(colors='#526174',labelsize=9)
    ax.grid(axis='y',color='#E8EDF2',linewidth=.7)
    ax.set_axisbelow(True)


def draw_overview(frame,year=None):
    d=select_period(frame,year)
    period=f"{d.fuel_month.min():%b %Y} – {d.fuel_month.max():%b %Y}"
    with plt.rc_context({'font.family':'DejaVu Sans','font.size':10,'axes.titleweight':'bold','text.color':'#192C42','axes.labelcolor':'#526174','text.parse_math':False}):
        fig,axs=plt.subplots(2,2,figsize=(14,9.2))
        fig.patch.set_facecolor('#F6F8FB')
        fig.subplots_adjust(left=.12,right=.97,top=.80,bottom=.17,hspace=.52,wspace=.35)
        fig.text(.06,.95,'What perfect foresight changes',fontsize=24,weight='bold')
        fig.text(.06,.91,f'MTA fuel hedging  /  {period}  /  {len(d)} months',fontsize=12,color='#526174')
        gap=d.reported_minus_optimized.mean()
        counts=int(d.optimized_coverage.eq(1).sum())
        bounds=f'{d.lower_bound.min():.0%}–{d.upper_bound.max():.0%}'
        fig.text(.06,.855,f'Mean reported-to-hindsight gap: ${gap:.4f}/gal',fontsize=14,weight='bold',color='#008775')
        fig.text(.62,.855,f'100% coverage: {counts}/{len(d)} months  ·  bounds: {bounds}',fontsize=11)
        for ax in axs.flat: style_axes(ax)
        ax=axs[0,0]
        means=[d[c].mean() for c,_,_,_ in POLICIES]
        labels=[label+(' *' if feasible and (~d[feasible]).any() else '') for _,label,_,feasible in POLICIES]
        ax.barh(labels,means,color=[p[2] for p in POLICIES],height=.54)
        ax.invert_yaxis();ax.set_xlim(0,max(means)*1.26)
        for i,v in enumerate(means):ax.text(v+.025,i,f'${v:.4f}',va='center',fontsize=10,weight='bold')
        ax.set(title='01  Average modeled cost',xlabel='USD/gallon · equal weight per month')
        ax.grid(False)
        ax=axs[0,1]
        x=d.fuel_month
        for col,label,color,_ in POLICIES:
            ax.plot(x,d[col],label=label,color=color,lw=2 if col!='cost_constant_50' else 1.3,ls='--' if col=='cost_constant_50' else '-',marker='o',ms=3)
        ax.set(title='02  Cost through time',ylabel='USD/gallon')
        ax.legend(frameon=False,fontsize=8,ncol=2,loc='upper left')
        ax.yaxis.set_major_formatter(StrMethodFormatter('${x:.1f}'))
        ax=axs[1,0]
        ax.bar(x-pd.Timedelta(days=5),d.reported_coverage,width=10,color='#C27835',label='Reported')
        ax.bar(x+pd.Timedelta(days=5),d.optimized_coverage,width=10,color='#008775',label='Perfect foresight')
        ax.plot(x,d.lower_bound,color='#718096',ls=':',lw=1,label='Allowed bounds')
        ax.plot(x,d.upper_bound,color='#718096',ls=':',lw=1)
        ax.set(title='03  Coverage selected',ylabel='Share of expected fuel',ylim=(0,1.18))
        ax.yaxis.set_major_formatter(PercentFormatter(1));ax.legend(frameon=False,ncol=3,fontsize=8,loc='upper left')
        ax=axs[1,1]
        colors=np.where(d.reported_minus_optimized>=0,'#008775','#C27835')
        ax.bar(x,d.reported_minus_optimized,width=18,color=colors)
        ax.axhline(0,color='#718096',lw=.8)
        ax.set(title='04  Reported minus perfect foresight',ylabel='Modeled difference (USD/gallon)')
        ax.yaxis.set_major_formatter(StrMethodFormatter('${x:.1f}'))
        for ax in [axs[0,1],axs[1,0],axs[1,1]]:
            ax.xaxis.set_major_locator(mdates.MonthLocator(interval=2 if len(d)>10 else 1))
            ax.xaxis.set_major_formatter(mdates.DateFormatter('%b\n%Y'))
            ax.margins(x=.04)
        fig.text(.06,.052,NOTE,fontsize=9,color='#526174',linespacing=1.6)
        if any(feas and (~d[feas]).any() for _,_,_,feas in POLICIES):
            fig.text(.58,.052,'* Baseline outside bounds in some months.\nNegative gaps are possible against an infeasible baseline.',fontsize=8,color='#A35B20')
    return fig


def draw_month(frame,fuel_month):
    month=pd.Timestamp(fuel_month)
    selected=frame.loc[frame.fuel_month.eq(month)]
    if len(selected)!=1: raise ValueError('Select exactly one available fuel month.')
    r=selected.iloc[0]
    s,k=r.market_price_usd_per_gallon,r.hedge_price_usd_per_gallon
    h=np.linspace(0,1,201)
    with plt.rc_context({'font.family':'DejaVu Sans','font.size':10,'text.color':'#192C42','text.parse_math':False}):
        fig,ax=plt.subplots(figsize=(11.5,5.8))
        fig.patch.set_facecolor('#F6F8FB');fig.subplots_adjust(left=.10,right=.97,top=.70,bottom=.22)
        fig.text(.07,.93,f'{month:%B %Y}: why this coverage?',fontsize=22,weight='bold')
        fig.text(.07,.865,f'Market: ${s:.3f}/gal  ·  Reported hedge: ${k:.3f}/gal  ·  Report used: {r.reporting_month:%b %Y} ({int(r.lead_months)}-month lead)',fontsize=11,color='#526174')
        relation='cheaper than' if k<s else 'more expensive than' if k>s else 'equal to'
        fig.text(.07,.795,f'Hedge price is {relation} market → chosen coverage {r.optimized_coverage:.0%}',fontsize=13,weight='bold',color='#008775')
        style_axes(ax)
        ax.plot(h,s+h*(k-s),color='#4776B4',lw=2,label='Modeled cost')
        ax.axvspan(r.lower_bound,r.upper_bound,color='#008775',alpha=.09,label='Feasible coverage')
        for label,value,color,marker in [('Reported',r.reported_coverage,'#C27835','o'),('Constant 50%',.5,'#718096','s'),('Perfect foresight',r.optimized_coverage,'#008775','*')]:
            feasible=r.lower_bound<=value<=r.upper_bound
            ax.scatter(value,s+value*(k-s),s=180 if marker=='*' else 60,c=color,marker=marker,zorder=4,label=f'{label}: {value:.0%}'+(' (outside bounds)' if not feasible else ''))
        ax.set(xlabel='Hedge coverage',ylabel='Modeled USD/gallon',xlim=(-.02,1.02))
        ax.xaxis.set_major_formatter(PercentFormatter(1));ax.yaxis.set_major_formatter(StrMethodFormatter('${x:.2f}'))
        ax.legend(frameon=False,fontsize=8,ncol=3,loc='upper left',bbox_to_anchor=(0,-.22))
        fig.text(.07,.025,'Realized market prices are known here. Historical hedge prices are not executable new-trade quotes.',fontsize=9,color='#526174')
    return fig
