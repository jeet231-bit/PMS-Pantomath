from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional

class F1Holding(BaseModel):
    isin: str
    symbol: str
    security: str
    market_cap: str
    sector: str
    holding: float
    holding_ex_sip: float
    holding_ex_all: float

class F2Fundamental(BaseModel):
    market_cap: float
    pe: float
    dividend: float

class F3MarketCap(BaseModel):
    label: str
    value: float

class F3Sector(BaseModel):
    label: str
    value: float

class F4TopHolding(BaseModel):
    name: str
    value: float

class F4Parameter(BaseModel):
    metric: str
    portfolio: str # Storing as str to allow text like "-" or "2,67,403"
    benchmark: str

class F4Rolling(BaseModel):
    metric: str
    portfolio: str
    benchmark: str

class F4TWRR(BaseModel):
    type_label: str
    fy26_td: str
    m1: str
    m3: str
    m6: str
    yr1: str
    yr3: str
    yr5: str
    since_inc: str

class F5TimeSeries(BaseModel):
    date: str
    portfolio: str
    benchmark: str

class StrategyInfo(BaseModel):
    strategy_name: str = ""
    inception_date: str = ""

class ReportData(BaseModel):
    id: str | None = None
    status: str = "draft"
    strategy_info: StrategyInfo = Field(default_factory=StrategyInfo)
    
    form1_holdings: List[F1Holding] = []
    form2_fundamentals: List[F2Fundamental] = []
    
    form3_market_cap: List[F3MarketCap] = []
    form3_sector: List[F3Sector] = []
    
    form4_top5: List[F4TopHolding] = []
    form4_parameters: List[F4Parameter] = []
    form4_rolling_5y: List[F4Rolling] = []
    form4_rolling_3y: List[F4Rolling] = []
    form4_twrr: List[F4TWRR] = []
    
    form5_timeseries: List[F5TimeSeries] = []
