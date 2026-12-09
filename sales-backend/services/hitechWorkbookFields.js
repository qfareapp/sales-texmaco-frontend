// Source labels from the supplied workbooks; no historical values or targets.
const groups = [
  { id: 'workforce', title: 'Manpower & working hours', source: 'HSE', fields: [
    ['employees', 'Average No of Employee / Day', 'HSE B9'], ['hours', 'Average Man hours worked / day', 'HSE B10'], ['safe_hours', 'Safe man hour accieved', 'HSE B11'],
  ] },
  { id: 'injuries', title: 'Injuries & first aid', source: 'HSE', fields: [
    ['first_aid', 'First Aid Incident Rate', 'HSE B12'], ['first_aid_cases', 'First-aid incidents (count)', 'HSE B12: daily count used for monthly incident total'], ['lost_time', 'Lost Time Injury case (Absent due to injury over 48 hours)', 'HSE B13'], ['restricted', 'Restricted work due to medical case', 'HSE B14'], ['fatality', 'Fatality', 'HSE B15'], ['minor', 'No of Minor Accident', 'HSE B16'],
  ] },
  { id: 'safety', title: 'Safety & environmental events', source: 'HSE', fields: [
    ['near_miss', 'Number of Near miss', 'HSE B17'], ['dangerous', 'Number of Dangorous Occurance (Including Property damage)', 'HSE B18'], ['fire', 'Number of Fire Incident', 'HSE B19'], ['environment', 'Number of Environmental incident', 'HSE B20'], ['complaints', 'Number of Public complaints', 'HSE B22'], ['unsafe', 'No of Unsafe Act', 'HSE B23'],
  ] },
  { id: 'activities', title: 'Safety activities', source: 'HSE', fields: [
    ['drills', 'Number of Mock Drill conducted', 'HSE B21'], ['meetings', 'No of Safety Committee Meeting', 'HSE B24'], ['toolbox', 'PEP/Tool Box Talk', 'HSE B23 (2022-23 and 2023-24)'],
  ] },
  { id: 'production', title: 'Production & delivery', source: 'KPI', fields: [
    ['production', 'Production', 'KPI A6', 'MT', 'Production', 'monthly'], ['dispatch', 'Total Dispatch', 'KPI A7', '%', 'Production', 'monthly'], ['delivery', 'On Time Delivary', 'KPI A8', '%', 'Marketing', 'monthly'], ['utilisation', 'Machine Utilization (2 Shifts/Day', 'KPI A9', '%', 'PPC', 'monthly'],
  ] },
  { id: 'quality', title: 'Quality, suppliers & maintenance', source: 'KPI', fields: [
    ['ftp', "Internal NC' Control (FTP)", 'KPI A10', '%', 'QA', 'monthly'], ['customer', 'Nos of Customer Complaint', 'KPI A11', 'Nos', 'QA', 'monthly'], ['improvement', 'Continual Improvement Process', 'KPI A12', 'Nos', 'QA', 'monthly'], ['fpy', 'Ext. Provider FPY', 'KPI A13', '%', 'Purchase', 'monthly'], ['otd', 'Ext. Provider OTD', 'KPI A14 (2023-24 and 2024-25)', '%', 'Purchase', 'quarterly'], ['maintenance', 'M/c preventive maintenanace plan vs actual (Half Yearly)', 'KPI A14/A15', '%', 'Maintenance', 'half-yearly'], ['scrap', 'Scrap generation(Monthly)', 'KPI A15/A16', '%', 'Store', 'monthly'],
  ] },
  { id: 'compliance', title: 'Safety & compliance KPIs', source: 'KPI', fields: [
    ['accident_kpi', 'No of Accident & Injury(Monthly)', 'KPI A16/A17', 'Nos', 'Safety', 'monthly'], ['drill_kpi', 'No of Mock Drill (Yearly)', 'KPI A17/A18; duration says quarterly', 'Nos', 'Safety', 'quarterly'], ['regulatory', 'Complain from the Reguletory Body (Monthly)', 'KPI A18/A19', 'Nos', 'Legal', 'monthly'],
  ] },
];

module.exports = groups.map(group => ({ ...group, fields: group.fields.map(([key, name, source, unit, department, frequency]) => ({
  key: `${group.source.toLowerCase()}.${key}`, name, source, unit: unit || 'As reported', department: department || 'Unassigned', frequency: frequency || 'monthly', calculationMethod: 'direct',
})) }));
