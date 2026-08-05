import ExcelJS from 'exceljs';
import https from 'https';
import http from 'http';
import { storagePut } from './storage';

// Local logo paths (bundled with server)
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PREMIERE_PATH = path.join(__dirname, 'logo_premiere.png');
const LOGO_GLOBO_PATH = path.join(__dirname, 'logo_globo.png');
const LOGO_SPORTV_PATH = path.join(__dirname, 'logo_sportv.png');

async function fetchImageBuffer(url: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    client.get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

interface CollaboratorExportData {
  id: number;
  name: string;
  cpf: string;
  email: string;
  phone: string;
  supplierName?: string;
  jobFunctionName?: string;
  eventName?: string;
  status?: string;
}

interface AccreditationExportData {
  collaboratorName: string;
  collaboratorCPF: string;
  supplierName: string;
  eventName: string;
  eventDate: string;
  location: string;
  confronto: string;
  jobFunctionName: string;
  access: string;
  status: string;
  createdAt: Date;
  approvedAt?: Date | null;
}

interface VehicleExportData {
  supplierName: string;
  model: string;
  plate: string;
  color: string;
  arrivalDateTime?: string;
}

/**
 * Generate Excel file for collaborators list
 */
export async function generateCollaboratorsExcel(
  collaborators: CollaboratorExportData[],
  eventName?: string
): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Colaboradores');

  // Define columns
  worksheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Nome', key: 'name', width: 30 },
    { header: 'CPF', key: 'cpf', width: 15 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Telefone', key: 'phone', width: 15 },
    { header: 'Fornecedor', key: 'supplierName', width: 25 },
    { header: 'Função', key: 'jobFunctionName', width: 20 },
    { header: 'Evento', key: 'eventName', width: 30 },
    { header: 'Status', key: 'status', width: 15 },
  ];

  // Style header row
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

  // Add data
  collaborators.forEach(collab => {
    worksheet.addRow(collab);
  });

  // Auto-filter
  worksheet.autoFilter = {
    from: 'A1',
    to: `I${collaborators.length + 1}`,
  };

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();

  // Upload to S3
  const timestamp = Date.now();
  const fileName = eventName 
    ? `colaboradores_${eventName.replace(/\s+/g, '_')}_${timestamp}.xlsx`
    : `colaboradores_${timestamp}.xlsx`;
  const fileKey = `exports/${fileName}`;

  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Generate Excel file for accreditations/credentials following the official model:
 * - Rows 1-5: Header area with logos (Globo left, SporTV center, Premiere below SporTV)
 * - Row 2, Col F: Date (aligned with ACESSO column)
 * - Row 7: People table header (EMPRESA, NOME, CPF, FUNÇÃO, ACESSO)
 * - Vehicles table after people data
 */
export async function generateAccreditationsExcel(
  accreditations: AccreditationExportData[],
  eventName: string,
  vehicles?: VehicleExportData[],
  confronto?: string
): Promise<{ url: string; fileKey: string; fileName: string }> {
  const { readFileSync, existsSync } = await import('fs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('CREDENCIAMENTO');

  // ---- Row heights for header area ----
  // Row 1: Globo + SporTV (tall), Row 2: Premiere (shorter), Row 3: spacer
  worksheet.getRow(1).height = 45;
  worksheet.getRow(2).height = 22;
  worksheet.getRow(3).height = 8;

  // ---- Logo Globo (top-left, row 1 only, col B) ----
  // Matches original: small square logo on the left
  try {
    if (existsSync(LOGO_GLOBO_PATH)) {
      const globoBuffer = readFileSync(LOGO_GLOBO_PATH);
      const globoId = workbook.addImage({
        buffer: new Uint8Array(globoBuffer) as any,
        extension: 'png',
      });
      // Globo: col B only, row 1 — compact square
      worksheet.addImage(globoId, {
        tl: { col: 1, row: 0 } as any,
        br: { col: 2, row: 1 } as any,
        editAs: 'oneCell',
      });
    }
  } catch (_e) { /* continue without logo */ }

  // ---- Logo SporTV (row 1, cols C-D) ----
  // Matches original: large text logo next to Globo
  try {
    if (existsSync(LOGO_SPORTV_PATH)) {
      const sportvBuffer = readFileSync(LOGO_SPORTV_PATH);
      const sportvId = workbook.addImage({
        buffer: new Uint8Array(sportvBuffer) as any,
        extension: 'png',
      });
      // SporTV: col C only (col 2 to 3), row 1 — narrower to match original
      worksheet.addImage(sportvId, {
        tl: { col: 2, row: 0 } as any,
        br: { col: 3, row: 1 } as any,
        editAs: 'oneCell',
      });
    }
  } catch (_e) { /* continue without logo */ }

  // ---- Logo Premiere (row 2, cols C-D — below SporTV) ----
  // Matches original: green Premiere banner below SporTV
  try {
    if (existsSync(LOGO_PREMIERE_PATH)) {
      const premiereBuffer = readFileSync(LOGO_PREMIERE_PATH);
      const premiereId = workbook.addImage({
        buffer: new Uint8Array(premiereBuffer) as any,
        extension: 'png',
      });
      // Premiere: col C only (col 2 to 3), row 2 — narrower to match original
      worksheet.addImage(premiereId, {
        tl: { col: 2, row: 1 } as any,
        br: { col: 3, row: 2 } as any,
        editAs: 'oneCell',
      });
    }
  } catch (_e) { /* continue without logo */ }

  // ---- Date (Row 1, Col F — same column as ACESSO, aligned right) ----
  const today = new Date();
  const dateStr = today.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const dateCell = worksheet.getCell('F1');
  dateCell.value = dateStr;
  dateCell.alignment = { horizontal: 'right', vertical: 'bottom' };
  dateCell.font = { size: 10 };

  // ---- People Table Header (Row 4) ----
  // Columns B-F: EMPRESA, NOME, CPF, FUNÇÃO, ACESSO
  const peopleHeaders = ['EMPRESA', 'NOME', 'CPF', 'FUNÇÃO', 'ACESSO'];
  const peopleCols = ['B', 'C', 'D', 'E', 'F'];
  worksheet.getRow(4).height = 18;
  peopleHeaders.forEach((header, i) => {
    const cell = worksheet.getCell(`${peopleCols[i]}4`);
    cell.value = header;
    cell.font = { bold: true, size: 10 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFBDD7EE' }
    };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });

  // ---- AutoFilter on people table ----
  const peopleDataEndRow = 4 + Math.max(accreditations.length, 5); // at least 5 rows for filter range
  worksheet.autoFilter = {
    from: 'B4',
    to: `F${peopleDataEndRow}`,
  };

  // ---- People Data (Row 5+) ----
  accreditations.forEach((acc, index) => {
    const rowIndex = 5 + index;
    const values = [
      (acc.supplierName || '').toUpperCase(),
      (acc.collaboratorName || '').toUpperCase(),
      acc.collaboratorCPF,
      (acc.jobFunctionName || '').toUpperCase(),
      (acc.access || '').toUpperCase(),
    ];
    values.forEach((val, i) => {
      const cell = worksheet.getCell(`${peopleCols[i]}${rowIndex}`);
      cell.value = val;
      cell.font = { size: 10 };
      cell.alignment = { horizontal: i === 1 ? 'left' : 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
  });

  // ---- Blank rows for empty people table (at least 5 data rows) ----
  const minPeopleRows = 5;
  for (let i = accreditations.length; i < minPeopleRows; i++) {
    const rowIndex = 5 + i;
    peopleCols.forEach((col) => {
      const cell = worksheet.getCell(`${col}${rowIndex}`);
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
  }

  // ---- Vehicles Table ----
  const vehiclesStartRow = Math.max(11, 5 + Math.max(accreditations.length, minPeopleRows) + 2);
  const vehicleHeaders = ['EMPRESA', 'MODELO', 'PLACA', 'COR', 'DATA E HORÁRIO DE CHEGADA'];
  const vehicleCols = ['B', 'C', 'D', 'E', 'F'];
  worksheet.getRow(vehiclesStartRow).height = 18;

  vehicleHeaders.forEach((header, i) => {
    const cell = worksheet.getCell(`${vehicleCols[i]}${vehiclesStartRow}`);
    cell.value = header;
    cell.font = { bold: true, size: 10 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFC5D9F1' }
    };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });

  if (vehicles && vehicles.length > 0) {
    vehicles.forEach((veh, index) => {
      const rowIndex = vehiclesStartRow + 1 + index;
      const values = [
        (veh.supplierName || '').toUpperCase(),
        (veh.model || '').toUpperCase(),
        (veh.plate || '').toUpperCase(),
        (veh.color || '').toUpperCase(),
        (veh.arrivalDateTime || '').toUpperCase(),
      ];
      values.forEach((val, i) => {
        const cell = worksheet.getCell(`${vehicleCols[i]}${rowIndex}`);
        cell.value = val;
        cell.font = { size: 10 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
    });
  }

  // ---- Blank rows for empty vehicles table (at least 5 data rows) ----
  const minVehicleRows = 5;
  const vehicleDataCount = vehicles?.length || 0;
  for (let i = vehicleDataCount; i < minVehicleRows; i++) {
    const rowIndex = vehiclesStartRow + 1 + i;
    vehicleCols.forEach((col) => {
      const cell = worksheet.getCell(`${col}${rowIndex}`);
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
  }

  // ---- Column Widths ----
  worksheet.getColumn('A').width = 3;
  worksheet.getColumn('B').width = 28;  // EMPRESA
  worksheet.getColumn('C').width = 35;  // NOME / MODELO
  worksheet.getColumn('D').width = 18;  // CPF / PLACA
  worksheet.getColumn('E').width = 25;  // FUNÇÃO / COR
  worksheet.getColumn('F').width = 30;  // ACESSO / DATA E HORÁRIO
  worksheet.getColumn('G').width = 5;

  // ---- Page Setup ----
  worksheet.pageSetup = {
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();

  // Upload to S3
  const label = (confronto || eventName).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '');
  const fileName = `credenciamentos_${label}.xlsx`;
  const fileKey = `exports/${fileName}`;

  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Generate Excel TEMPLATE for collaborators batch import
 * Columns match exactly the manual form labels in CollaboratorForm.tsx
 */
export async function generateCollaboratorsTemplate(): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Colaboradores');

  // Header row — names match CollaboratorForm.tsx labels exactly
  worksheet.columns = [
    { header: 'Nome Completo *', key: 'name', width: 30 },
    { header: 'CPF *', key: 'cpf', width: 15 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Telefone', key: 'phone', width: 15 },
    { header: 'Função', key: 'jobFunction', width: 25 },
    { header: 'Fornecedor', key: 'supplierName', width: 30 },
    { header: 'Acesso', key: 'access', width: 20 },
    { header: 'Informações do Veículo', key: 'vehicleInfo', width: 35 },
  ];

  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
  headerRow.height = 22;

  // Example row (row 2) — user can overwrite this row with real data
  worksheet.addRow({
    name: 'João da Silva',
    cpf: '12345678901',
    email: 'joao@exemplo.com',
    phone: '11999999999',
    jobFunction: 'Câmera',
    supplierName: 'Nome do Fornecedor (opcional)',
    access: 'Acesso opcional',
    vehicleInfo: 'Informação opcional do veículo',
  });

  const exampleRow = worksheet.getRow(2);
  exampleRow.font = { italic: true, color: { argb: 'FF808080' } };

  // Instructions sheet
  const instrSheet = workbook.addWorksheet('Instruções');
  instrSheet.getColumn(1).width = 90;
  instrSheet.addRow(['INSTRUÇÕES PARA IMPORTAÇÃO DE COLABORADORES EM LOTE']);
  instrSheet.getRow(1).font = { bold: true, size: 14 };
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos obrigatórios (marcados com *):']);
  instrSheet.addRow(['  - Nome Completo: Nome completo do colaborador']);
  instrSheet.addRow(['  - CPF: Apenas números (11 dígitos), sem pontos ou traços']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos opcionais:']);
  instrSheet.addRow(['  - Email: Endereço de e-mail válido (opcional)']);
  instrSheet.addRow(['  - Telefone: Apenas números, com DDD (ex: 11999999999) (opcional)']);
  instrSheet.addRow(['  - Função: Nome exato da função cadastrada no sistema']);
  instrSheet.addRow(['  - Fornecedor: Nome do fornecedor (para vincular o colaborador ao fornecedor correto)']);
  instrSheet.addRow(['  - Acesso: Tipo de acesso do colaborador']);
  instrSheet.addRow(['  - Informações do Veículo: Dados do veículo do colaborador']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho (linha 1). A linha 2 é um exemplo — você pode sobrescrevê-la com dados reais.']);
  instrSheet.addRow(['Os dados começam a ser lidos a partir da linha 2. Linhas vazias são ignoradas automaticamente.']);

  const buffer = await workbook.xlsx.writeBuffer();
  const ts = Date.now();
  const fileName = `template_colaboradores_${ts}.xlsx`;
  const fileKey = `templates/${fileName}`;
  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Generate Excel TEMPLATE for vehicles batch import
 */
export async function generateVehiclesTemplate(): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Veículos');

  worksheet.columns = [
    { header: 'Placa *', key: 'plate', width: 12 },
    { header: 'Modelo *', key: 'model', width: 25 },
    { header: 'Marca', key: 'brand', width: 20 },
    { header: 'Cor', key: 'color', width: 15 },
    { header: 'Ano', key: 'year', width: 10 },
    { header: 'Nome do Motorista', key: 'driverName', width: 30 },
    { header: 'CPF do Motorista', key: 'driverCpf', width: 15 },
    { header: 'Observações', key: 'notes', width: 30 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };
  headerRow.height = 20;

  // Example row
  worksheet.addRow({
    plate: 'ABC1234',
    model: 'Sprinter',
    brand: 'Mercedes-Benz',
    color: 'Branco',
    year: 2022,
    driverName: 'Carlos Motorista',
    driverCpf: '98765432100',
    notes: 'Van de equipamentos',
  });

  const exampleRow = worksheet.getRow(2);
  exampleRow.font = { italic: true, color: { argb: 'FF808080' } };

  // Instructions sheet
  const instrSheet = workbook.addWorksheet('Instruções');
  instrSheet.getColumn(1).width = 80;
  instrSheet.addRow(['INSTRUÇÕES PARA IMPORTAÇÃO DE VEÍCULOS']);
  instrSheet.getRow(1).font = { bold: true, size: 14 };
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos obrigatórios (marcados com *):']);
  instrSheet.addRow(['  - Placa: Placa do veículo (formato ABC1234 ou ABC1D23 - Mercosul)']);
  instrSheet.addRow(['  - Modelo: Modelo do veículo (ex: Sprinter, Hilux, S10)']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos opcionais:']);
  instrSheet.addRow(['  - Marca: Fabricante do veículo']);
  instrSheet.addRow(['  - Cor: Cor do veículo']);
  instrSheet.addRow(['  - Ano: Ano de fabricação (4 dígitos)']);
  instrSheet.addRow(['  - Nome do Motorista: Nome do motorista responsável']);
  instrSheet.addRow(['  - CPF do Motorista: CPF do motorista (apenas números)']);
  instrSheet.addRow(['  - Observações: Informações adicionais']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho (linha 1). A linha 2 é um exemplo — você pode sobrescrevê-la com dados reais.']);
  instrSheet.addRow(['Os dados começam a ser lidos a partir da linha 2. Linhas vazias são ignoradas automaticamente.']);

  const buffer = await workbook.xlsx.writeBuffer();
  const tsV = Date.now();
  const fileName = `template_veiculos_${tsV}.xlsx`;
  const fileKey = `templates/${fileName}`;
  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Generate Excel export for vehicles
 */
export async function generateVehiclesExcel(
  vehicles: Array<{
    plate: string;
    model: string;
    brand?: string | null;
    color?: string | null;
    year?: number | null;
    supplierName?: string;
    driverName?: string | null;
    driverCpf?: string | null;
    status?: string;
    eventName?: string;
  }>,
  eventName?: string
): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Veículos');

  worksheet.columns = [
    { header: 'Placa', key: 'plate', width: 12 },
    { header: 'Modelo', key: 'model', width: 25 },
    { header: 'Marca', key: 'brand', width: 20 },
    { header: 'Cor', key: 'color', width: 15 },
    { header: 'Ano', key: 'year', width: 10 },
    { header: 'Fornecedor', key: 'supplierName', width: 25 },
    { header: 'Motorista', key: 'driverName', width: 30 },
    { header: 'CPF Motorista', key: 'driverCpf', width: 15 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Evento', key: 'eventName', width: 30 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF70AD47' } };

  vehicles.forEach(v => worksheet.addRow(v));

  worksheet.autoFilter = { from: 'A1', to: `J${vehicles.length + 1}` };

  const buffer = await workbook.xlsx.writeBuffer();
  const timestamp = Date.now();
  const fileName = eventName
    ? `veiculos_${eventName.replace(/\s+/g, '_')}_${timestamp}.xlsx`
    : `veiculos_${timestamp}.xlsx`;
  const fileKey = `exports/${fileName}`;
  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Parse uploaded Excel file for vehicles batch import
 */
export async function parseVehiclesExcel(buffer: ArrayBuffer): Promise<{
  data: Array<{
    plate: string;
    model: string;
    brand?: string;
    color?: string;
    year?: number;
    driverName?: string;
    driverCpf?: string;
    notes?: string;
  }>;
  errors: Array<{ row: number; message: string }>;
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) throw new Error('Planilha não encontrada');

  const data: any[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // skip header only — example row (row 2) can be overwritten with real data

    const firstCell = row.getCell(1).value?.toString().trim();
    if (!firstCell) return; // skip empty rows

    const plate = row.getCell(1).value?.toString().trim();
    const model = row.getCell(2).value?.toString().trim();
    const brand = row.getCell(3).value?.toString().trim();
    const color = row.getCell(4).value?.toString().trim();
    const yearRaw = row.getCell(5).value;
    const driverName = row.getCell(6).value?.toString().trim();
    const driverCpf = row.getCell(7).value?.toString().trim();
    const notes = row.getCell(8).value?.toString().trim();

    if (!plate || !model) {
      errors.push({ row: rowNumber, message: 'Placa e Modelo são obrigatórios' });
      return;
    }

    // Validate plate format (ABC1234 or ABC1D23 Mercosul)
    const plateClean = plate.replace(/[-\s]/g, '').toUpperCase();
    if (!/^[A-Z]{3}[0-9]{4}$/.test(plateClean) && !/^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plateClean)) {
      errors.push({ row: rowNumber, message: `Placa inválida: ${plate} (use formato ABC1234 ou ABC1D23)` });
      return;
    }

    const year = yearRaw ? Number(yearRaw) : undefined;
    if (year && (year < 1900 || year > new Date().getFullYear() + 1)) {
      errors.push({ row: rowNumber, message: `Ano inválido: ${year}` });
      return;
    }

    if (driverCpf) {
      const cpfClean = driverCpf.replace(/\D/g, '');
      if (cpfClean.length !== 11) {
        errors.push({ row: rowNumber, message: `CPF do motorista inválido na linha ${rowNumber}` });
        return;
      }
    }

    data.push({
      plate: plateClean,
      model,
      brand: brand || undefined,
      color: color || undefined,
      year: year || undefined,
      driverName: driverName || undefined,
      driverCpf: driverCpf ? driverCpf.replace(/\D/g, '') : undefined,
      notes: notes || undefined,
    });
  });

  return { data, errors };
}

/**
 * Parse uploaded Excel file for batch import of collaborators
 * Columns (matching CollaboratorForm.tsx labels):
 *   1: Nome Completo *
 *   2: CPF *
 *   3: Email (opcional)
 *   4: Telefone (opcional)
 *   5: Função (optional)
 *   6: Fornecedor (optional)
 *   7: Acesso (optional)
 *   8: Informações do Veículo (optional)
 * Row 1 = header (skipped)
 * Row 2+ = data (example row on row 2 is treated as data if filled, skipped if empty)
 */
export async function parseCollaboratorsExcel(buffer: ArrayBuffer): Promise<{
  data: Array<{
    name: string;
    cpf: string;
    email: string;
    phone: string;
    jobFunction?: string;
    supplierName?: string;
    access?: string;
    vehicleInfo?: string;
  }>;
  errors: Array<{ row: number; message: string }>;
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Planilha não encontrada');
  }

  const data: any[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  worksheet.eachRow((row, rowNumber) => {
    // Skip header row (row 1)
    if (rowNumber === 1) return;

    const name = row.getCell(1).value?.toString().trim();
    const cpf = row.getCell(2).value?.toString().trim();
    const email = row.getCell(3).value?.toString().trim();
    const phone = row.getCell(4).value?.toString().trim();
    const jobFunction = row.getCell(5).value?.toString().trim();
    const supplierName = row.getCell(6).value?.toString().trim();
    const access = row.getCell(7).value?.toString().trim();
    const vehicleInfo = row.getCell(8).value?.toString().trim();

    // Skip completely empty rows
    if (!name && !cpf && !email && !phone) return;

    // Validate required fields (only name and CPF are required)
    if (!name || !cpf) {
      errors.push({
        row: rowNumber,
        message: `Campos obrigatórios faltando (Nome Completo, CPF)`,
      });
      return;
    }

    // Basic CPF validation (11 digits)
    const cpfClean = cpf.replace(/\D/g, '');
    if (cpfClean.length !== 11) {
      errors.push({
        row: rowNumber,
        message: `CPF inválido na linha ${rowNumber}: deve conter 11 dígitos (sem pontos ou traços)`,
      });
      return;
    }

    // Basic email validation (only if provided)
    if (email && !email.includes('@')) {
      errors.push({
        row: rowNumber,
        message: `Email inválido na linha ${rowNumber}: "${email}"`,
      });
      return;
    }

    data.push({
      name,
      cpf: cpfClean,
      email,
      phone,
      jobFunction: jobFunction || undefined,
      supplierName: supplierName || undefined,
      access: access || undefined,
      vehicleInfo: vehicleInfo || undefined,
    });
  });

  return { data, errors };
}

/**
 * Generate Excel TEMPLATE for events batch import
 */
export async function generateEventsTemplate(): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Eventos');

  // Columns match EventForm.tsx labels exactly
  // Prazo de Cadastro (D-4) e Fechamento (D-3) são calculados automaticamente a partir da Data do Evento
  worksheet.columns = [
    { header: 'Nome do Evento *', key: 'name', width: 40 },
    { header: 'Data do Evento * (DD/MM/AAAA)', key: 'eventDate', width: 28 },
    { header: 'Local', key: 'location', width: 30 },
    { header: 'Confronto', key: 'confronto', width: 30 },
    { header: 'WO', key: 'wo', width: 15 },
    { header: 'Federação', key: 'federation', width: 20 },
    { header: 'Tipo de Evento', key: 'eventType', width: 20 },
    { header: 'Observações', key: 'notes', width: 35 },
  ];

  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFED7D31' } };
  headerRow.height = 22;

  // Example row (row 2) — user can overwrite this row with real data
  worksheet.addRow({
    name: 'Copa do Brasil',
    eventDate: '09/06/2026',
    location: 'Arena MRV - Belo Horizonte/MG',
    confronto: 'Atlético-MG x São Paulo',
    wo: 'WO-2026-001',
    federation: 'CBF',
    eventType: 'Futebol',
    notes: 'Observação opcional',
  });

  const exampleRow = worksheet.getRow(2);
  exampleRow.font = { italic: true, color: { argb: 'FF808080' } };

  // Instructions sheet
  const instrSheet = workbook.addWorksheet('Instruções');
  instrSheet.getColumn(1).width = 90;
  instrSheet.addRow(['INSTRUÇÕES PARA IMPORTAÇÃO DE EVENTOS EM LOTE']);
  instrSheet.getRow(1).font = { bold: true, size: 14 };
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos obrigatórios (marcados com *):']);
  instrSheet.addRow(['  - Nome do Evento: Nome completo do evento']);
  instrSheet.addRow(['  - Data do Evento: Data no formato DD/MM/AAAA (ex: 09/06/2026)']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos opcionais:']);
  instrSheet.addRow(['  - Local: Endereço/nome do local do evento']);
  instrSheet.addRow(['  - Confronto: Times/participantes (ex: Flamengo x Vasco)']);
  instrSheet.addRow(['  - WO: Número da Work Order']);
  instrSheet.addRow(['  - Federação: Nome da federação responsável']);
  instrSheet.addRow(['  - Tipo de Evento: Modalidade esportiva (ex: Futebol, Vôlei)']);
  instrSheet.addRow(['  - Observações: Informações adicionais']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['CALCULADO AUTOMATICAMENTE (não é necessário preencher):']);
  instrSheet.addRow(['  - Prazo de Cadastro: calculado como D-4 (4 dias antes da Data do Evento)']);
  instrSheet.addRow(['  - Fechamento: calculado como D-3 (3 dias antes da Data do Evento)']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho (linha 1). A linha 2 é um exemplo — você pode sobrescrevê-la com dados reais.']);
  instrSheet.addRow(['Os dados começam a ser lidos a partir da linha 2. Linhas vazias são ignoradas automaticamente.']);
  instrSheet.addRow(['Datas devem estar no formato DD/MM/AAAA. Datas inválidas causarão erro na linha correspondente.']);

  const buffer = await workbook.xlsx.writeBuffer();
  const tsE = Date.now();
  const fileName = `template_eventos_${tsE}.xlsx`;
  const fileKey = `templates/${fileName}`;
  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Parse events Excel file for batch import
 */
export async function parseEventsExcel(buffer: ArrayBuffer): Promise<{
  data: Array<{
    name: string;
    eventDate: string;
    registrationDeadline: string;
    credentialReleaseDate: string;
    location?: string;
    confronto?: string;
    wo?: string;
    federation?: string;
    eventType?: string;
    notes?: string;
  }>;
  errors: Array<{ row: number; message: string }>;
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Planilha não encontrada');
  }

  const data: any[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  function parseDateCell(value: any): string | null {
    if (!value) return null;
    // If ExcelJS returns a Date object
    if (value instanceof Date) {
      const y = value.getFullYear();
      const m = String(value.getMonth() + 1).padStart(2, '0');
      const d = String(value.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    // If it's a string in DD/MM/AAAA or DD/MM/YYYY format
    const str = value.toString().trim();
    const match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (match) {
      const [, d, m, y] = match;
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    // Try ISO format YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    return null;
  }

  worksheet.eachRow((row, rowNumber) => {
    // Skip header row (row 1) only — example row (row 2) can be overwritten with real data
    if (rowNumber <= 1) return;

    // Column order matches the new template (sem Prazo de Cadastro e Fechamento):
    // 1=Nome, 2=Data, 3=Local, 4=Confronto, 5=WO, 6=Federação, 7=Tipo, 8=Observações
    const name = row.getCell(1).value?.toString().trim();
    const eventDateRaw = row.getCell(2).value;
    const location = row.getCell(3).value?.toString().trim() || undefined;
    const confronto = row.getCell(4).value?.toString().trim() || undefined;
    const wo = row.getCell(5).value?.toString().trim() || undefined;
    const federation = row.getCell(6).value?.toString().trim() || undefined;
    const eventType = row.getCell(7).value?.toString().trim() || undefined;
    const notes = row.getCell(8).value?.toString().trim() || undefined;

    // Skip empty rows
    if (!name && !eventDateRaw) return;

    if (!name) {
      errors.push({ row: rowNumber, message: 'Nome do evento é obrigatório' });
      return;
    }

    const eventDate = parseDateCell(eventDateRaw);
    if (!eventDate) {
      errors.push({ row: rowNumber, message: `Data do Evento inválida (use DD/MM/AAAA): "${eventDateRaw}"` });
      return;
    }

    // Calcular automaticamente: D-4 = Prazo de Cadastro, D-3 = Fechamento
    const dateObj = new Date(eventDate + 'T12:00:00Z');
    const deadlineObj = new Date(dateObj);
    deadlineObj.setUTCDate(dateObj.getUTCDate() - 4);
    const releaseObj = new Date(dateObj);
    releaseObj.setUTCDate(dateObj.getUTCDate() - 3);

    const registrationDeadline = deadlineObj.toISOString().split('T')[0];
    const credentialReleaseDate = releaseObj.toISOString().split('T')[0];

    data.push({
      name,
      eventDate,
      registrationDeadline,
      credentialReleaseDate,
      location,
      confronto,
      wo,
      federation,
      eventType,
      notes,
    });
  });

  return { data, errors };
}

/**
 * Generate Excel TEMPLATE for suppliers batch import
 */
export async function generateSuppliersTemplate(): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Fornecedores');

  // Header row
  worksheet.columns = [
    { header: 'Nome *', key: 'name', width: 35 },
    { header: 'CNPJ', key: 'cnpj', width: 20 },
    { header: 'Nome do Contato', key: 'contactName', width: 30 },
    { header: 'Email do Contato', key: 'contactEmail', width: 35 },
    { header: 'Telefone do Contato', key: 'contactPhone', width: 20 },
  ];

  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF217346' } };
  headerRow.height = 22;

  // Example row (row 2)
  worksheet.addRow({
    name: 'Empresa Exemplo LTDA',
    cnpj: '12345678000195',
    contactName: 'João Silva',
    contactEmail: 'joao@empresa.com',
    contactPhone: '11999999999',
  });

  const exampleRow = worksheet.getRow(2);
  exampleRow.font = { italic: true, color: { argb: 'FF808080' } };

  // Instructions sheet
  const instrSheet = workbook.addWorksheet('Instruções');
  instrSheet.getColumn(1).width = 90;
  instrSheet.addRow(['INSTRUÇÕES PARA IMPORTAÇÃO DE FORNECEDORES EM LOTE']);
  instrSheet.getRow(1).font = { bold: true, size: 14 };
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos obrigatórios (marcados com *):']);
  instrSheet.addRow(['  - Nome: Nome completo ou razão social do fornecedor']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos opcionais:']);
  instrSheet.addRow(['  - CNPJ: Apenas números (14 dígitos), sem pontos, barras ou traços']);
  instrSheet.addRow(['  - Nome do Contato: Nome da pessoa de contato na empresa']);
  instrSheet.addRow(['  - Email do Contato: Endereço de e-mail válido do contato']);
  instrSheet.addRow(['  - Telefone do Contato: Apenas números, com DDD (ex: 11999999999)']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho (linha 1). A linha 2 é um exemplo — você pode sobrescrevê-la com dados reais.']);
  instrSheet.addRow(['Os dados começam a ser lidos a partir da linha 2. Linhas vazias são ignoradas automaticamente.']);
  instrSheet.addRow(['Fornecedores com o mesmo nome serão ignorados (não duplicados).']);

  const buffer = await workbook.xlsx.writeBuffer();
  const ts = Date.now();
  const fileName = `template_fornecedores_${ts}.xlsx`;
  const fileKey = `templates/${fileName}`;
  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Parse uploaded Excel file for batch import of suppliers
 * Columns:
 *   1: Nome *
 *   2: CNPJ (opcional)
 *   3: Nome do Contato (opcional)
 *   4: Email do Contato (opcional)
 *   5: Telefone do Contato (opcional)
 * Row 1 = header (skipped)
 * Row 2+ = data
 */
export async function parseSuppliersExcel(buffer: ArrayBuffer): Promise<{
  data: Array<{
    name: string;
    cnpj?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
  }>;
  errors: Array<{ row: number; message: string }>;
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Planilha não encontrada');
  }

  const data: any[] = [];
  const errors: Array<{ row: number; message: string }> = [];

  worksheet.eachRow((row, rowNumber) => {
    // Skip header row
    if (rowNumber === 1) return;

    const name = row.getCell(1).value?.toString().trim();
    const cnpj = row.getCell(2).value?.toString().trim();
    const contactName = row.getCell(3).value?.toString().trim();
    const contactEmail = row.getCell(4).value?.toString().trim();
    const contactPhone = row.getCell(5).value?.toString().trim();

    // Skip completely empty rows
    if (!name && !cnpj && !contactName && !contactEmail && !contactPhone) return;

    // Validate required fields
    if (!name) {
      errors.push({
        row: rowNumber,
        message: `Campo obrigatório faltando (Nome) na linha ${rowNumber}`,
      });
      return;
    }

    // Basic CNPJ validation (14 digits, if provided)
    if (cnpj) {
      const cnpjClean = cnpj.replace(/\D/g, '');
      if (cnpjClean.length !== 14) {
        errors.push({
          row: rowNumber,
          message: `CNPJ inválido na linha ${rowNumber}: deve conter 14 dígitos (sem pontos, barras ou traços)`,
        });
        return;
      }
      data.push({
        name,
        cnpj: cnpjClean,
        contactName: contactName || undefined,
        contactEmail: contactEmail || undefined,
        contactPhone: contactPhone || undefined,
      });
      return;
    }

    // Basic email validation (only if provided)
    if (contactEmail && !contactEmail.includes('@')) {
      errors.push({
        row: rowNumber,
        message: `Email inválido na linha ${rowNumber}: "${contactEmail}"`,
      });
      return;
    }

    data.push({
      name,
      cnpj: undefined,
      contactName: contactName || undefined,
      contactEmail: contactEmail || undefined,
      contactPhone: contactPhone || undefined,
    });
  });

  return { data, errors };
}
