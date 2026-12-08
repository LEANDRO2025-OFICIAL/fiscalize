import { conciliar } from "./conciliar";
import { parseCsvErp } from "./csv";
import { exportarCsv } from "./exportar";
import type { RegistroPncp } from "./tipos";

const csvErp = `Número do Contrato;Ano;CNPJ do Fornecedor;Fornecedor;Objeto;Valor;Data da Assinatura;Modalidade
001/2025;2025;11.111.111/0001-11;Alfa Serviços Ltda (fictícia);Aquisição de material de escritório para as secretarias;125.000,50;10/02/2025;Pregão eletrônico
002/2025;2025;22.222.222/0001-22;Beta Informática ME (fictícia);Locação de equipamentos de informática;80.000,00;17/02/2025;Licitação
003/2025;2025;33.333.333/0001-33;Gama Construções (fictícia);Reforma da unidade básica de saúde central;450.000,00;03/03/2025;Concorrência
0046/2025;2025;44.444.444/0001-44;Delta Alimentos (fictícia);Fornecimento de gêneros alimentícios para merenda escolar;212.340,75;24/03/2025;Pregão
005/2025;2025;55.555.555/0001-55;Épsilon Transportes (fictícia);Contratação de transporte escolar rural;310.000,00;10/03/2025;Licitação
006/2025;2025;66.666.666/0001-66;Zeta Limpeza (fictícia);Serviços de limpeza urbana emergencial;45.900,00;10/11/2025;Dispensa de licitação
007/2025;2025;77.777.777/0001-77;Eta Medicamentos (fictícia);Aquisição de medicamentos da atenção básica;98.500,00;01/08/2025;Dispensa
008/2025;2025;88.888.888/0001-88;Teta Engenharia (fictícia);Pavimentação asfáltica de vias urbanas;1.250.000,00;14/05/2025;Concorrência
009/2025;2025;99.999.999/0001-99;Iota Eventos (fictícia);Apresentação artística na festa municipal;60.000,00;02/06/2025;Inexigibilidade
010/2025;2025;12.121.212/0001-12;Kapa Tecnologia (fictícia);Licenciamento de software de gestão tributária;175.000,00;2025-06-16;Pregão
`;

const pncp: RegistroPncp[] = [
  { numeroControlePNCP: "00000000000100-2-000001/2025", numeroContratoEmpenho: "001/2025", anoContrato: 2025, niFornecedor: "11111111000111", nomeRazaoSocialFornecedor: "Alfa Serviços Ltda (fictícia)", objetoContrato: "Aquisição de material de escritório para as secretarias", valorGlobal: 125000.5, dataAssinatura: "2025-02-10", dataPublicacaoPncp: "2025-02-20" },
  { numeroControlePNCP: "00000000000100-2-000002/2025", numeroContratoEmpenho: "2/2025", anoContrato: 2025, niFornecedor: "22222222000122", nomeRazaoSocialFornecedor: "Beta Informática ME (fictícia)", objetoContrato: "Locação de equipamentos de informática", valorGlobal: 88000, dataAssinatura: "2025-02-17", dataPublicacaoPncp: "2025-03-05" },
  { numeroControlePNCP: "00000000000100-2-000003/2025", numeroContratoEmpenho: "003/2025", anoContrato: 2025, niFornecedor: "33333333000199", nomeRazaoSocialFornecedor: "Gama Construções (fictícia)", objetoContrato: "Reforma da unidade básica de saúde central", valorGlobal: 450000, dataAssinatura: "2025-03-03", dataPublicacaoPncp: "2025-03-20" },
  { numeroControlePNCP: "00000000000100-2-000004/2025", numeroContratoEmpenho: "CT 64/2025", anoContrato: 2025, niFornecedor: "44444444000144", nomeRazaoSocialFornecedor: "Delta Alimentos (fictícia)", objetoContrato: "Fornecimento de gêneros alimentícios para merenda escolar", valorGlobal: 212340.75, dataAssinatura: "2025-03-24", dataPublicacaoPncp: "2025-04-10" },
  { numeroControlePNCP: "00000000000100-2-000005/2025", numeroContratoEmpenho: "005/2025", anoContrato: 2025, niFornecedor: "55555555000155", nomeRazaoSocialFornecedor: "Épsilon Transportes (fictícia)", objetoContrato: "Contratação de transporte escolar rural", valorGlobal: 310000, dataAssinatura: "2025-03-10", dataPublicacaoPncp: "2025-05-05" },
  { numeroControlePNCP: "00000000000100-2-000008/2025", numeroContratoEmpenho: "8/2025", anoContrato: 2025, niFornecedor: "88888888000188", nomeRazaoSocialFornecedor: "Teta Engenharia (fictícia)", objetoContrato: "Pavimentação asfáltica em vias urbanas", valorGlobal: 1250000, dataAssinatura: "2025-05-14", dataPublicacaoPncp: "2025-05-30" },
  { numeroControlePNCP: "00000000000100-2-000009/2025", numeroContratoEmpenho: "009/2025", anoContrato: 2025, niFornecedor: "99999999000199", nomeRazaoSocialFornecedor: "Iota Eventos (fictícia)", objetoContrato: "Apresentação artística na festa municipal", valorGlobal: 60000, dataAssinatura: "2025-06-02", dataPublicacaoPncp: "2025-06-10" },
  { numeroControlePNCP: "00000000000100-2-000010/2025", numeroContratoEmpenho: "010/2025", anoContrato: 2025, niFornecedor: "12121212000112", nomeRazaoSocialFornecedor: "Kapa Tecnologia (fictícia)", objetoContrato: "Serviço de manutenção predial", valorGlobal: 175000, dataAssinatura: "2025-06-16", dataPublicacaoPncp: "2025-06-25" },
  { numeroControlePNCP: "00000000000100-2-000777/2025", numeroContratoEmpenho: "777/2025", anoContrato: 2025, niFornecedor: "13131313000113", nomeRazaoSocialFornecedor: "Lambda Papelaria (fictícia)", objetoContrato: "Fornecimento de papel A4", valorGlobal: 22000, dataAssinatura: "2025-07-07", dataPublicacaoPncp: "2025-07-15" },
];

const feriados = ["2025-01-01", "2025-03-03", "2025-03-04", "2025-04-18", "2025-04-21", "2025-05-01", "2025-06-19", "2025-09-07", "2025-10-12", "2025-11-02", "2025-11-15", "2025-12-25"];
const hoje = "2025-11-20";
const { registros, erros } = parseCsvErp(csvErp);

export const demo = {
  csvErp,
  pncp,
  hoje,
  feriados,
  registrosErp: registros,
  errosCsv: erros,
  resultado: conciliar(registros, pncp, { hoje, feriados }),
  csvResultado: exportarCsv(conciliar(registros, pncp, { hoje, feriados })),
};
