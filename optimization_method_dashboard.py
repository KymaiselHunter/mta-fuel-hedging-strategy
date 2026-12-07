"""Professor-facing formulation and solve trace for the existing hindsight model."""
from dataclasses import dataclass
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib.ticker import PercentFormatter, StrMethodFormatter
from scipy.optimize import linprog
from optimization_visualization import validate_results

NAVY='#192C42'
MUTED='#526174'
TEAL='#008775'
BLUE='#4776B4'
ORANGE='#C27835'


@dataclass
class ModelTrace:
    rows: pd.DataFrame
    objective_constant: float
    objective_coefficients: np.ndarray
    monthly_objective: float
    joint_objective: float
    objective_difference: float
    solver_message: str


def solve_trace(frame, fuel_month=None):
    """Solve both equivalent formulations from the selected input rows.

    Monthly endpoint choices mirror Thiha's calculation. A fresh joint LP
    independently checks the objective. No inputs or exported results are edited.
    """
    all_rows=validate_results(frame)
    if fuel_month is None:
        d=all_rows.copy()
    else:
        month=pd.Timestamp(fuel_month)
        d=all_rows.loc[all_rows.fuel_month.eq(month)].copy()
        if len(d)!=1:raise ValueError('Choose an available fuel month.')
    s=d.market_price_usd_per_gallon.to_numpy()
    k=d.hedge_price_usd_per_gallon.to_numpy()
    lo=d.lower_bound.to_numpy()
    hi=d.upper_bound.to_numpy()
    slope=k-s
    chosen=np.where(slope<0,hi,lo)
    monthly_cost=s+chosen*slope
    n=len(d)
    constant=float(s.mean())
    coefficients=slope/n
    joint=linprog(c=coefficients,bounds=list(zip(lo,hi)),method='highs')
    if not joint.success:
        raise RuntimeError(f'The joint linear program did not solve successfully: {joint.message}')
    if not np.isfinite(joint.fun) or not np.isfinite(joint.x).all():
        raise RuntimeError('The solver returned non-finite results.')
    if np.any(joint.x<lo-1e-10) or np.any(joint.x>hi+1e-10):
        raise RuntimeError('The solver returned an infeasible coverage vector.')
    joint_cost=s+joint.x*slope
    joint_objective=constant+float(joint.fun)
    if not np.allclose(monthly_cost,d.cost_optimized,rtol=0,atol=1e-10):
        raise ValueError('The monthly solve disagrees with the supplied result table.')
    if not np.allclose(chosen,d.optimized_coverage,rtol=0,atol=1e-10):
        raise ValueError('The monthly coverage disagrees with the supplied result table.')
    if not np.isclose(joint_objective,monthly_cost.mean(),rtol=0,atol=1e-10):
        raise RuntimeError('The monthly and joint objectives do not match.')
    if not np.isclose(joint_cost.mean(),joint_objective,rtol=0,atol=1e-10):
        raise RuntimeError('The returned LP coverage does not reproduce its objective.')
    d['cost_slope']=slope
    d['monthly_solution']=chosen
    d['joint_solution']=joint.x
    d['recomputed_cost']=monthly_cost
    d['joint_cost']=joint_cost
    d['bound_selected']=np.where(lo==hi,'Fixed coverage',np.where(slope<0,'Upper bound',np.where(slope>0,'Lower bound','Tie → lower bound')))
    return ModelTrace(d.reset_index(drop=True),constant,coefficients,float(monthly_cost.mean()),joint_objective,abs(float(monthly_cost.mean())-joint_objective),str(joint.message))


def trace_table(model):
    d=model.rows
    return pd.DataFrame({
        'Fuel month':d.fuel_month.dt.strftime('%Y-%m'),
        'Report used':d.reporting_month.dt.strftime('%Y-%m'),
        'S ($/gal)':d.market_price_usd_per_gallon,
        'K ($/gal)':d.hedge_price_usd_per_gallon,
        'K − S':d.cost_slope,
        'Lower bound':d.lower_bound,
        'Upper bound':d.upper_bound,
        'Monthly h*':d.monthly_solution,
        'Joint LP h*':d.joint_solution,
        'C(h*) ($/gal)':d.recomputed_cost,
        'Selection':d.bound_selected,
    })


def _panel(fig,box,label):
    x,y,w,h=box
    patch=FancyBboxPatch((x,y),w,h,boxstyle='round,pad=0.006,rounding_size=0.009',transform=fig.transFigure,facecolor='white',edgecolor='#DDE5EC',linewidth=.8,zorder=-1)
    fig.patches.append(patch)
    fig.text(x+.014,y+h-.035,label,fontsize=11,weight='bold',color=TEAL)


def _text(fig,x,y,value,size=11,color=NAVY,weight='normal',math=False):
    return fig.text(x,y,value,fontsize=size,color=color,weight=weight,va='top',linespacing=1.5,parse_math=math)


def draw_method_dashboard(model):
    d=model.rows
    n=len(d)
    single=n==1
    r=d.iloc[0]
    with plt.rc_context({'font.family':'DejaVu Sans','font.size':10,'text.color':NAVY,'axes.labelcolor':MUTED,'text.parse_math':False}):
        fig=plt.figure(figsize=(16,10.8),facecolor='#F6F8FB')
        _text(fig,.045,.964,'How the optimal hedge is calculated',25,weight='bold')
        period=f'{r.fuel_month:%B %Y}' if single else f'{d.fuel_month.min():%b %Y}–{d.fuel_month.max():%b %Y}'
        _text(fig,.045,.918,f'BUSA 630  /  {period}  /  '+('One-month model' if single else f'Full-period model · {n} decision variables'),12,MUTED)
        _text(fig,.755,.957,'LINEAR OPTIMIZATION',10,TEAL,'bold')
        _text(fig,.755,.933,'Perfect-foresight benchmark',10,MUTED)

        xs=[.045,.282,.519,.756]
        for x,label in zip(xs,['01  INPUTS','02  DECISION VARIABLE','03  OBJECTIVE','04  CONSTRAINTS']):
            _panel(fig,(x,.665,.211,.212),label)

        x=xs[0]+.014
        if single:
            _text(fig,x,.818,f'S = ${r.market_price_usd_per_gallon:.3f}/gal\nRealized diesel market price',12)
            _text(fig,x,.760,f'K = ${r.hedge_price_usd_per_gallon:.3f}/gal\nReported average hedge price',12)
            _text(fig,x,.699,f'Report: {r.reporting_month:%b %Y} · {int(r.lead_months)}-month lead',9,MUTED)
        else:
            _text(fig,x,.818,'Sₜ = realized market price\nKₜ = reported hedge price',12)
            _text(fig,x,.755,f'{n} monthly price pairs\nFRED diesel + MTA positions',11)
            _text(fig,x,.697,'Each month keeps its own prices.',9,MUTED)

        x=xs[1]+.014
        _text(fig,x,.818,r'$h_t$ = share of fuel hedged',13,math=True)
        _text(fig,x,.777,'Continuous: any feasible fraction\nUnhedged share = 1 − hₜ',11)
        _text(fig,x,.724,'One h for this delivery month.' if single else f'Choose {n} separate coverage levels.',11,weight='bold')
        _text(fig,x,.692,'0% / 100% are outcomes, not binary inputs.',8.8,MUTED)

        x=xs[2]+.014
        _text(fig,x,.818,'Minimize modeled fuel cost',12,weight='bold')
        _text(fig,x,.778,r'$C_t(h_t)=(1-h_t)S_t+h_tK_t$',12,math=True)
        if single:
            _text(fig,x,.734,f'min  {r.market_price_usd_per_gallon:.3f} + ({r.cost_slope:.3f})h',12,weight='bold')
            _text(fig,x,.694,'USD per gallon for this month.',10,MUTED)
        else:
            _text(fig,x,.737,rf'$\min_{{h_1,\ldots,h_{{{n}}}}}\;\frac{{1}}{{{n}}}\sum_{{t=1}}^{{{n}}}C_t(h_t)$',13,math=True)
            _text(fig,x,.691,'Equal-month mean USD/gallon.',10,MUTED)

        x=xs[3]+.014
        _text(fig,x,.818,r'$h_{min,t}\leq h_t\leq h_{max,t}$',14,math=True)
        uniform=d.lower_bound.nunique()==1 and d.upper_bound.nunique()==1
        bounds=f'{r.lower_bound:.0%} ≤ h ≤ {r.upper_bound:.0%}' if uniform else 'Bounds are specified by month.'
        _text(fig,x,.777,bounds,12,weight='bold')
        _text(fig,x,.742,'No shared budget or volume cap.\nNo link between monthly choices.',10.5)
        _text(fig,x,.691,'50% is a comparison, not a constraint.',9,MUTED)

        _text(fig,.045,.627,'THE SOLUTION FLOW',12,weight='bold')
        if single:
            slope=float(r.cost_slope)
            choice=('Only feasible h' if r.lower_bound==r.upper_bound else 'Choose upper bound' if slope<0 else 'Choose lower bound' if slope>0 else 'Tie: choose lower bound')
            steps=[('1  Read prices',f'S = {r.market_price_usd_per_gallon:.3f}\nK = {r.hedge_price_usd_per_gallon:.3f}  USD/gal'),('2  Find the slope',f'K − S = {slope:+.3f}\nCost '+('falls as h rises' if slope<0 else 'rises as h rises' if slope>0 else 'is flat in h')),('3  Choose coverage',f'{choice}\nh* = {r.monthly_solution:.0%}'),('4  Calculate cost',f'C(h*) = ${r.recomputed_cost:.5f}\nper gallon'),('5  Verify the solve','One-variable LP\nSame optimal objective')]
        else:
            steps=[('1  Read inputs',f'{n} price pairs\n+ each month’s bounds'),('2  Find each slope','Kₜ − Sₜ\nDirection of cost change'),('3  Choose each hₜ','Kₜ < Sₜ → upper bound\nKₜ ≥ Sₜ → lower bound'),('4  Evaluate costs',f'Compute {n} monthly costs\nThen take their mean'),('5  Verify together',f'One LP with {n} variables\nCompare objective values')]
        for i,(title,body) in enumerate(steps):
            sx=.045+i*.19
            _panel(fig,(sx,.452,.166,.139),title)
            _text(fig,sx+.014,.534,body,10.3)
            if i<4:
                fig.patches.append(FancyArrowPatch((sx+.174,.520),(sx+.184,.520),transform=fig.transFigure,arrowstyle='-|>',mutation_scale=14,lw=1.3,color=TEAL))

        if single:
            _text(fig,.045,.415,'WHY THE MINIMUM IS AT THIS COVERAGE',11,weight='bold')
            ax=fig.add_axes([.075,.152,.495,.215])
            h=np.linspace(0,1,201)
            ax.plot(h,r.market_price_usd_per_gallon+h*r.cost_slope,color=BLUE,lw=2.3,label='Cost C(h)')
            ax.axvspan(r.lower_bound,r.upper_bound,color=TEAL,alpha=.1,label='Feasible interval')
            ax.scatter(r.monthly_solution,r.recomputed_cost,s=170,color=TEAL,marker='*',zorder=5,label=f'Optimum: {r.monthly_solution:.0%}')
            ax.scatter(r.reported_coverage,r.cost_reported,s=45,color=ORANGE,zorder=4,label=f'Reported: {r.reported_coverage:.0%}')
            ax.xaxis.set_major_formatter(PercentFormatter(1))
            ax.yaxis.set_major_formatter(StrMethodFormatter('${x:.2f}'))
            ax.set(xlim=(-.025,1.025),xlabel='Decision variable h: hedge coverage',ylabel='Modeled USD/gallon')
            ax.legend(frameon=False,fontsize=8,loc='best')
            _text(fig,.625,.415,'SUBSTITUTE THE OPTIMAL DECISION',11,weight='bold')
            _text(fig,.625,.370,f'C({r.monthly_solution:.2f}) = (1 − {r.monthly_solution:.2f}) × {r.market_price_usd_per_gallon:.3f}\n               + {r.monthly_solution:.2f} × {r.hedge_price_usd_per_gallon:.3f}',12)
            _text(fig,.625,.300,f'Optimal cost: ${r.recomputed_cost:.5f}/gal',17,TEAL,'bold')
            _text(fig,.625,.249,f'Reported coverage cost: ${r.cost_reported:.5f}/gal\nReported-to-optimum gap: ${r.reported_minus_optimized:.5f}/gal',10.5)
            if not r.reported_feasible:
                _text(fig,.625,.204,'Reported coverage is outside the specified bounds.',9,ORANGE)
            _text(fig,.625,.175,f'Joint LP check: ${model.joint_objective:.5f}/gal\nObjective difference: {model.objective_difference:.2e}',10,MUTED)
        else:
            _text(fig,.045,.415,'THE OPTIMAL COVERAGE VECTOR',11,weight='bold')
            ax=fig.add_axes([.075,.152,.495,.215])
            pos=np.arange(n)
            ax.plot(pos,d.monthly_solution,color=TEAL,lw=1.5,zorder=2)
            ax.scatter(pos,d.monthly_solution,color=TEAL,s=37,zorder=3)
            # Zero-coverage months stay visible as dots on the zero line.
            ax.set_xticks(pos,d.fuel_month.dt.strftime('%b\n%y'),fontsize=8)
            ax.set(ylim=(-.1,1.14),ylabel='Optimal hedge coverage',xlabel='Fuel delivery month')
            ax.yaxis.set_major_formatter(PercentFormatter(1))
            _text(fig,.625,.415,'SEPARATE MONTHS = ONE JOINT MODEL',11,weight='bold')
            _text(fig,.625,.370,f'Monthly endpoint solves   ${model.monthly_objective:.6f}/gal',13,weight='bold')
            _text(fig,.625,.326,f'Joint LP · {n} variables      ${model.joint_objective:.6f}/gal',13,TEAL,'bold')
            _text(fig,.625,.280,f'Objective difference: {model.objective_difference:.2e}\nSciPy/HiGHS: optimal solution verified',10,MUTED)
            _text(fig,.625,.227,'Each cost depends only on its own hₜ.\nEach bound applies only to its own month.\nNo shared constraint creates a trade-off.',11)
            _text(fig,.625,.148,'Equal prices: all feasible h tie; monthly rule picks the lower bound.',8.6,MUTED)
        ax.spines[['top','right']].set_visible(False)
        ax.spines[['left','bottom']].set_color('#CDD8E2')
        ax.tick_params(colors=MUTED)
        ax.grid(axis='y',color='#E5EBF0');ax.set_axisbelow(True)
        _text(fig,.045,.075,'Coverage varies by delivery month. This is separable linear optimization, not dynamic programming.',10,NAVY)
        _text(fig,.045,.044,'Perfect foresight uses realized prices and historical average hedge prices. Results are modeled per-gallon comparisons, not achievable savings.',9,MUTED)
    return fig
