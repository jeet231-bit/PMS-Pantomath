import os
import shutil
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from datetime import datetime

def _fill_table_absolute(table, start_row, data_list, keys):
    for i, item_dict in enumerate(data_list):
        r = start_row + i
        if r >= len(table.rows): break
        for col_idx, key in enumerate(keys):
            if col_idx < len(table.columns):
                val = item_dict.get(key, "") if isinstance(item_dict, dict) else getattr(item_dict, key, "")
                table.cell(r, col_idx).text = str(val).strip()

def _fill_pie_chart(chart, data_list, label_key, value_key):
    if not data_list: return
    chart_data = CategoryChartData()
    categories = []
    values = []
    for item in data_list:
        lbl = item.get(label_key, "") if isinstance(item, dict) else getattr(item, label_key, "")
        val = item.get(value_key, 0) if isinstance(item, dict) else getattr(item, value_key, 0)
        try:
            val = float(str(val).replace('%','').replace(',','').strip())
        except:
            val = 0.0
        categories.append(str(lbl))
        values.append(val)
    chart_data.categories = categories
    # Ensure there is at least one data point
    if categories:
        chart_data.add_series('Series 1', tuple(values))
        chart.replace_data(chart_data)

def _fill_line_chart(chart, data_list, date_key, port_key, bm_key):
    if not data_list: return
    chart_data = CategoryChartData()
    categories = []
    vals_port = []
    vals_bm = []
    for item in data_list:
        date_lbl = item.get(date_key, "") if isinstance(item, dict) else getattr(item, date_key, "")
        p_val = item.get(port_key, 0) if isinstance(item, dict) else getattr(item, port_key, 0)
        b_val = item.get(bm_key, 0) if isinstance(item, dict) else getattr(item, bm_key, 0)
        
        try: p_val = float(str(p_val).replace(',','').replace('%','').strip())
        except: p_val = 0.0
        try: b_val = float(str(b_val).replace(',','').replace('%','').strip())
        except: b_val = 0.0
        
        categories.append(str(date_lbl))
        vals_port.append(p_val)
        vals_bm.append(b_val)
        
    chart_data.categories = categories
    if categories:
        chart_data.add_series('Portfolio', tuple(vals_port))
        chart_data.add_series('Benchmark', tuple(vals_bm))
        chart.replace_data(chart_data)

def generate_report_pptx(template_path: str, output_path: str, report_data: dict):
    if not os.path.exists(template_path):
        raise FileNotFoundError(f"Template not found at {template_path}")
        
    shutil.copy2(template_path, output_path)
    prs = Presentation(output_path)
    
    s_info = report_data.get('strategy_info', {})
    s_name = s_info.get('strategy_name', 'ACE Multicap')
    if not s_name: s_name = 'ACE Multicap'
    inc_date = s_info.get('inception_date', '23 Aug 2018')
    if not inc_date: inc_date = '23 Aug 2018'
    
    current_month_year = datetime.today().strftime('%B %Y').upper()
    
    # 1. Update Master Slide Text (Title & Headers)
    for master in prs.slide_masters:
        for shape in master.shapes:
            if shape.has_text_frame:
                for p in shape.text_frame.paragraphs:
                    for run in p.runs:
                        if 'ACE MULTICAP FACTSHEET' in run.text:
                            run.text = run.text.replace('ACE MULTICAP FACTSHEET', f'{s_name.upper()} FACTSHEET')
                        if 'JANUARY 2026' in run.text:
                            run.text = run.text.replace('JANUARY 2026', current_month_year)
                        if '23 Aug 2018' in run.text:
                            run.text = run.text.replace('23 Aug 2018', inc_date)
    
    # 2. Update Tables and Charts
    if len(prs.slides) >= 2:
        slide1 = prs.slides[0]
        if len(slide1.shapes) > 0 and slide1.shapes[0].has_table:
            slide1.shapes[0].table.cell(0, 1).text = s_name

        slide2 = prs.slides[1]
        shapes = slide2.shapes
        
        # Tables
        if len(shapes) > 0 and shapes[0].has_table:
            _fill_table_absolute(shapes[0].table, 1, report_data.get('form4_top5', []), ['name', 'value'])
        if len(shapes) > 1 and shapes[1].has_table:
            _fill_table_absolute(shapes[1].table, 1, report_data.get('form4_parameters', []), ['metric', 'portfolio', 'benchmark'])
        if len(shapes) > 3 and shapes[3].has_table:
            _fill_table_absolute(shapes[3].table, 1, report_data.get('form4_twrr', []), 
                ['type_label', 'fy26_td', 'm1', 'm3', 'm6', 'yr1', 'yr3', 'yr5', 'since_inc'])
        if len(shapes) > 12 and shapes[12].has_table:
            tb = shapes[12].table
            _fill_table_absolute(tb, 1, report_data.get('form4_rolling_5y', []), ['metric', 'portfolio', 'benchmark'])
            _fill_table_absolute(tb, 4, report_data.get('form4_rolling_3y', []), ['metric', 'portfolio', 'benchmark'])

        # Charts
        if len(shapes) > 5 and shapes[5].has_chart:
            _fill_pie_chart(shapes[5].chart, report_data.get('form3_market_cap', []), 'label', 'value')
        if len(shapes) > 8 and shapes[8].has_chart:
            _fill_pie_chart(shapes[8].chart, report_data.get('form3_sector', []), 'label', 'value')
        if len(shapes) > 13 and shapes[13].has_chart:
            _fill_line_chart(shapes[13].chart, report_data.get('form5_timeseries', []), 'date', 'portfolio', 'benchmark')

    prs.save(output_path)
    return output_path
