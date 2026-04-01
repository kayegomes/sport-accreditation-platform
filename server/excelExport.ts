import ExcelJS from 'exceljs';
import { storagePut } from './storage';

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
 * Generate Excel file for accreditations/credentials
 */
export async function generateAccreditationsExcel(
  accreditations: AccreditationExportData[],
  eventName: string
): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Credenciamentos');

  if (accreditations.length > 0) {
    const first = accreditations[0];

    // Header Info (Rows 2-4)
    worksheet.getCell('B2').value = 'CAMPEONATO';
    worksheet.getCell('B2').font = { bold: true };
    worksheet.getCell('E2').value = first.eventName;

    worksheet.getCell('B3').value = 'CONFRONTO';
    worksheet.getCell('B3').font = { bold: true };
    worksheet.getCell('E3').value = first.confronto || '';

    worksheet.getCell('B4').value = 'LOCAL';
    worksheet.getCell('B4').font = { bold: true };
    worksheet.getCell('E4').value = first.location || '';

    // Table Headers (Row 6)
    const headerRow = worksheet.getRow(6);
    headerRow.values = [null, 'EMPRESA', 'NOME', 'CPF', 'FUNÇÃO', 'ACESSO', 'STATUS'];
    headerRow.font = { bold: true };

    // Style Table Headers
    ['B', 'C', 'D', 'E', 'F', 'G'].forEach(col => {
      const cell = worksheet.getCell(`${col}6`);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD9D9D9' }
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });

    // Add data starting from Row 7
    accreditations.forEach((acc, index) => {
      const rowIndex = 7 + index;
      const row = worksheet.getRow(rowIndex);
      row.values = [
        null,
        acc.supplierName,
        acc.collaboratorName,
        acc.collaboratorCPF,
        acc.jobFunctionName,
        acc.access || '',
        acc.status
      ];

      // Add borders to data cells
      ['B', 'C', 'D', 'E', 'F', 'G'].forEach(col => {
        const cell = worksheet.getCell(`${col}${rowIndex}`);
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
    });

    // Set column widths
    worksheet.getColumn('A').width = 5;
    worksheet.getColumn('B').width = 25;
    worksheet.getColumn('C').width = 35;
    worksheet.getColumn('D').width = 20;
    worksheet.getColumn('E').width = 25;
    worksheet.getColumn('F').width = 20;
    worksheet.getColumn('G').width = 15;
  }

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();

  // Upload to S3
  const timestamp = Date.now();
  const fileName = `credenciamentos_${eventName.replace(/\s+/g, '_')}_${timestamp}.xlsx`;
  const fileKey = `exports/${fileName}`;

  const { url } = await storagePut(fileKey, buffer as any, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  return { url, fileKey, fileName };
}

/**
 * Generate Excel TEMPLATE for collaborators batch import
 */
export async function generateCollaboratorsTemplate(): Promise<{ url: string; fileKey: string; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Colaboradores');

  // Header row
  worksheet.columns = [
    { header: 'Nome *', key: 'name', width: 30 },
    { header: 'CPF *', key: 'cpf', width: 15 },
    { header: 'Email *', key: 'email', width: 30 },
    { header: 'Telefone *', key: 'phone', width: 15 },
    { header: 'Função (nome exato)', key: 'jobFunction', width: 25 },
    { header: 'Observações', key: 'notes', width: 30 },
  ];

  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
  headerRow.height = 20;

  // Example row
  worksheet.addRow({
    name: 'João da Silva',
    cpf: '12345678901',
    email: 'joao@exemplo.com',
    phone: '11999999999',
    jobFunction: 'Câmera',
    notes: 'Observação opcional',
  });

  const exampleRow = worksheet.getRow(2);
  exampleRow.font = { italic: true, color: { argb: 'FF808080' } };

  // Instructions sheet
  const instrSheet = workbook.addWorksheet('Instruções');
  instrSheet.getColumn(1).width = 80;
  instrSheet.addRow(['INSTRUÇÕES PARA IMPORTAÇÃO DE COLABORADORES']);
  instrSheet.getRow(1).font = { bold: true, size: 14 };
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos obrigatórios (marcados com *):']);
  instrSheet.addRow(['  - Nome: Nome completo do colaborador']);
  instrSheet.addRow(['  - CPF: Apenas números (11 dígitos), sem pontos ou traços']);
  instrSheet.addRow(['  - Email: Endereço de e-mail válido']);
  instrSheet.addRow(['  - Telefone: Apenas números, com DDD']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['Campos opcionais:']);
  instrSheet.addRow(['  - Função: Nome exato da função cadastrada no sistema']);
  instrSheet.addRow(['  - Observações: Informações adicionais']);
  instrSheet.addRow(['']);
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho da planilha. A linha 2 é apenas um exemplo e será ignorada.']);

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `template_colaboradores.xlsx`;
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
  instrSheet.addRow(['ATENÇÃO: Não altere o cabeçalho da planilha. A linha 2 é apenas um exemplo e será ignorada.']);

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `template_veiculos.xlsx`;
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
    if (rowNumber === 1) return; // skip header
    // skip example row if it matches the template example
    const firstCell = row.getCell(1).value?.toString().trim();
    if (!firstCell || firstCell === 'ABC1234') return;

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
 * Parse uploaded Excel file for batch import
 */
export async function parseCollaboratorsExcel(buffer: ArrayBuffer): Promise<{
  data: Array<{
    name: string;
    cpf: string;
    email: string;
    phone: string;
    jobFunction?: string;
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

  // Expected columns: Nome, CPF, Email, Telefone, Função (optional), Veículo (optional)
  worksheet.eachRow((row, rowNumber) => {
    // Skip header row
    if (rowNumber === 1) return;

    const name = row.getCell(1).value?.toString().trim();
    const cpf = row.getCell(2).value?.toString().trim();
    const email = row.getCell(3).value?.toString().trim();
    const phone = row.getCell(4).value?.toString().trim();
    const jobFunction = row.getCell(5).value?.toString().trim();
    const vehicleInfo = row.getCell(6).value?.toString().trim();

    // Validate required fields
    if (!name || !cpf || !email || !phone) {
      errors.push({
        row: rowNumber,
        message: 'Campos obrigatórios faltando (Nome, CPF, Email, Telefone)',
      });
      return;
    }

    // Basic CPF validation (11 digits)
    const cpfClean = cpf.replace(/\D/g, '');
    if (cpfClean.length !== 11) {
      errors.push({
        row: rowNumber,
        message: 'CPF inválido (deve conter 11 dígitos)',
      });
      return;
    }

    // Basic email validation
    if (!email.includes('@')) {
      errors.push({
        row: rowNumber,
        message: 'Email inválido',
      });
      return;
    }

    data.push({
      name,
      cpf: cpfClean,
      email,
      phone,
      jobFunction: jobFunction || undefined,
      vehicleInfo: vehicleInfo || undefined,
    });
  });

  return { data, errors };
}
