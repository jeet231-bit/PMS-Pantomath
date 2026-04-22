import pandas as pd
excel_path = r"C:\Users\Darsh.karkar\OneDrive - pantomath\New Initiatives - 2026\2. PMS Management\reference docs\New Microsoft Excel Worksheet.xlsx"
xl = pd.ExcelFile(excel_path)
print("Sheets:", xl.sheet_names)
for sheet in xl.sheet_names:
    df = pd.read_excel(xl, sheet_name=sheet)
    print(f"--- {sheet} ---")
    print(df.head(10).to_string())
