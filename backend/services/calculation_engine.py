from decimal import Decimal, getcontext

getcontext().prec = 10

def calculate_alpha(portfolio_return: float, benchmark_return: float) -> float:
    p = Decimal(str(portfolio_return))
    b = Decimal(str(benchmark_return))
    alpha = p - b
    return float(alpha)

def calculate_cagr(beginning_value: float, ending_value: float, years: float) -> float:
    if years <= 0:
        return 0.0
    bv = Decimal(str(beginning_value))
    ev = Decimal(str(ending_value))
    y = Decimal(str(years))
    
    if bv <= 0:
        return 0.0
        
    cagr = (ev / bv) ** (Decimal('1.0') / y) - Decimal('1.0')
    return float(cagr)

def calculate_rolling_returns(time_series: list, months_window: int = 12) -> list:
    rolling_returns = []
    for i in range(len(time_series) - months_window):
        start_val = Decimal(str(time_series[i]['portfolio_value']))
        end_val = Decimal(str(time_series[i + months_window]['portfolio_value']))
        
        bench_start = Decimal(str(time_series[i]['benchmark_value']))
        bench_end = Decimal(str(time_series[i + months_window]['benchmark_value']))
        
        port_ret = (end_val - start_val) / start_val if start_val != 0 else Decimal('0')
        bench_ret = (bench_end - bench_start) / bench_start if bench_start != 0 else Decimal('0')
        
        rolling_returns.append({
            'period_end': time_series[i + months_window]['month'],
            'portfolio_return': float(port_ret),
            'benchmark_return': float(bench_ret)
        })
    return rolling_returns
