import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ApiConnectivityError, completeReceipt, createAppointment, createIdempotencyKey, decideExcessDisposition, getReceipt, getWmsCapabilities, listAddresses, listAppointments, listDepositors, listProducts, listWarehouses, putawayReceiptItem, recordDepositorDecision, recordDiscrepancyTreatment, recordReceiptCount, requestExcessDisposition, startReceipt, type Appointment, type CatalogOption, type Receipt, type WmsCapabilities } from '../lib/api';

const timeZone = 'America/Sao_Paulo';
const discrepancyOptions = [
  { code: '', label: 'Sem divergência' },
  { code: 'AVARIA', label: 'Avaria' },
  { code: 'SUSPEITA_QUALIDADE', label: 'Suspeita' },
  { code: 'PRODUTO_DIVERGENTE', label: 'Produto' },
  { code: 'LOTE_DIVERGENTE', label: 'Lote' },
  { code: 'SERIE_DIVERGENTE', label: 'Série' },
  { code: 'VALIDADE_DIVERGENTE', label: 'Validade' },
  { code: 'UNIDADE_DIVERGENTE', label: 'Unidade' },
] as const;
type ReceiptLine = { productId: string; expected: string; unit: string; lot: string; expiry: string; serialNumber: string };
type CountDraft = { receiptId: string; itemId: string; quantity: number; note?: string; reasonCode?: string; operationId: string; savedAt: string };
const COUNT_DRAFTS_KEY = 'estoque-mais.receipt-count-drafts.v1';

function isCountDraft(value: unknown): value is CountDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Partial<CountDraft>;
  return typeof draft.receiptId === 'string' && /^\d+$/.test(draft.receiptId)
    && typeof draft.itemId === 'string' && /^\d+$/.test(draft.itemId)
    && typeof draft.quantity === 'number' && Number.isFinite(draft.quantity) && draft.quantity >= 0
    && typeof draft.operationId === 'string' && /^[0-9a-f-]{36}$/i.test(draft.operationId)
    && typeof draft.savedAt === 'string' && Number.isFinite(Date.parse(draft.savedAt))
    && (draft.note === undefined || typeof draft.note === 'string')
    && (draft.reasonCode === undefined || typeof draft.reasonCode === 'string');
}

function remainingExcess(item: Receipt['items'][number]): number {
  const marked = (item.excessRequests ?? []).filter((entry) => entry.status === 'marcada_para_entrega').reduce((total, entry) => total + Number(entry.quantity), 0);
  return Math.max(0, Number(item.receivedQuantity) - Number(item.expectedQuantity) - marked);
}

export default function AppointmentsScreen() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [depositors, setDepositors] = useState<CatalogOption[]>([]);
  const [warehouses, setWarehouses] = useState<CatalogOption[]>([]);
  const [products, setProducts] = useState<CatalogOption[]>([]);
  const [addressOptions, setAddressOptions] = useState<CatalogOption[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [depositorId, setDepositorId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [invoiceRefs, setInvoiceRefs] = useState('');
  const [proofRef, setProofRef] = useState('');
  const [lines, setLines] = useState<ReceiptLine[]>([{ productId: '', expected: '1', unit: 'un', lot: '', expiry: '', serialNumber: '' }]);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [addresses, setAddresses] = useState<Record<string, string>>({});
  const [reasonCodes, setReasonCodes] = useState<Record<string, string>>({});
  const [conditions, setConditions] = useState<Record<string, 'disponivel' | 'quarentena' | 'avariado'>>({});
  const [putawayKeys, setPutawayKeys] = useState<Record<string, string>>({});
  const [completionKey, setCompletionKey] = useState('');
  const [countDrafts, setCountDrafts] = useState<CountDraft[]>([]);
  const [capabilities, setCapabilities] = useState<WmsCapabilities>({ canRequestExcessDisposition: false, canDecideExcessDisposition: false, canTreatDiscrepancies: false, canRecordDepositorDecision: false });
  const [excessQuantities, setExcessQuantities] = useState<Record<string, string>>({});
  const [excessReasons, setExcessReasons] = useState<Record<string, string>>({});
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [treatmentNotes, setTreatmentNotes] = useState<Record<string, string>>({});
  const [treatmentEvidence, setTreatmentEvidence] = useState<Record<string, string>>({});
  const [depositorRepresentatives, setDepositorRepresentatives] = useState<Record<string, string>>({});
  const [depositorDecisions, setDepositorDecisions] = useState<Record<string, string>>({});
  const [depositorDecisionTimes, setDepositorDecisionTimes] = useState<Record<string, string>>({});
  const [depositorDecisionEvidence, setDepositorDecisionEvidence] = useState<Record<string, string>>({});

  const persistCountDrafts = async (drafts: CountDraft[]) => {
    await AsyncStorage.setItem(COUNT_DRAFTS_KEY, JSON.stringify(drafts));
    setCountDrafts(drafts);
  };

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try { setAppointments(await listAppointments()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar agendamentos.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([listAppointments(), listDepositors(), getWmsCapabilities()]).then(([items, availableDepositors, availableCapabilities]) => {
      if (active) { setAppointments(items); setDepositors(availableDepositors); setCapabilities(availableCapabilities); }
    })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar agendamentos.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    void AsyncStorage.getItem(COUNT_DRAFTS_KEY).then((raw) => {
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) setCountDrafts(parsed.filter(isCountDraft));
    }).catch(() => setError('Não foi possível ler os rascunhos locais.'));
  }, []);

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a operação.'); }
    finally { setBusy(false); }
  }, []);

  const chooseDepositor = (id: string) => run(async () => {
    setDepositorId(id); setWarehouseId('');
    setWarehouses(await listWarehouses(id));
  });

  const submitAppointment = () => run(async () => {
    const invoices = invoiceRefs.split(',').map((reference) => reference.trim()).filter(Boolean).map((reference) => ({ reference }));
    const created = await createAppointment({ depositorId: depositorId.trim(), warehouseId: warehouseId.trim(), startsAt, endsAt, timeZone, invoices, proof: { reference: proofRef.trim() } });
    setProofRef(''); setInvoiceRefs('');
    await refresh();
    setError(`Agendamento ${created.id} criado.`);
  });

  const beginReceipt = (appointmentId: string) => run(async () => {
    const selectedLines = lines.filter((line) => line.productId.trim());
    if (!selectedLines.length) throw new Error('Adicione ao menos um produto ao recebimento.');
    for (const line of selectedLines) {
      const product = products.find((entry) => entry.id === line.productId);
      if (!product) throw new Error('Recarregue os produtos autorizados antes de iniciar.');
      if (product.controlsLot && !line.lot.trim()) throw new Error(`Informe o lote de ${product.name}.`);
      if (product.controlsExpiry && !line.expiry.trim()) throw new Error(`Informe a validade de ${product.name}.`);
      if (product.controlsSerial && (!line.serialNumber.trim() || Number(line.expected) !== 1)) throw new Error(`Informe uma série e quantidade 1 para ${product.name}.`);
    }
    const items = selectedLines.map((line) => ({ productId: line.productId.trim(), expectedQuantity: Number(line.expected), unit: line.unit.trim() || 'un', ...(line.lot.trim() ? { lot: line.lot.trim() } : {}), ...(line.expiry.trim() ? { expiry: line.expiry.trim() } : {}), ...(line.serialNumber.trim() ? { serialNumber: line.serialNumber.trim() } : {}) }));
    const created = await startReceipt(appointmentId, items);
    const nextReceipt = await getReceipt(created.id);
    setReceipt(nextReceipt);
    setAddressOptions(await listAddresses(nextReceipt.depositorId, nextReceipt.warehouseId));
    setSelectedAppointment(null);
  });

  const prepareReceipt = (appointment: Appointment) => run(async () => {
    setSelectedAppointment(appointment);
    setProducts(await listProducts(appointment.depositorId));
    setLines([{ productId: '', expected: '1', unit: 'un', lot: '', expiry: '', serialNumber: '' }]);
  });

  const saveCount = (itemId: string) => run(async () => {
    const draft: CountDraft = { receiptId: receipt!.id, itemId, quantity: Number(counts[itemId]), note: notes[itemId] || undefined, reasonCode: reasonCodes[itemId] || undefined, operationId: createIdempotencyKey(), savedAt: new Date().toISOString() };
    try {
      await recordReceiptCount(draft.receiptId, draft.itemId, draft.quantity, draft.note, draft.reasonCode, draft.operationId);
      setReceipt(await getReceipt(receipt!.id));
    } catch (cause) {
      if (!(cause instanceof ApiConnectivityError)) throw cause;
      await persistCountDrafts([...countDrafts, draft]);
      setError('Rascunho salvo no dispositivo; não enviado nem confirmado pela API. Reconecte e use “Enviar à API”.');
    }
  });

  const sendCountDraft = (draft: CountDraft) => run(async () => {
    await recordReceiptCount(draft.receiptId, draft.itemId, draft.quantity, draft.note, draft.reasonCode, draft.operationId);
    await persistCountDrafts(countDrafts.filter((entry) => entry.operationId !== draft.operationId));
    if (receipt?.id === draft.receiptId) setReceipt(await getReceipt(draft.receiptId));
  });

  const requestExcess = (itemId: string) => run(async () => {
    const item = receipt!.items.find((candidate) => candidate.id === itemId)!;
    const quantity = Number(excessQuantities[itemId] ?? remainingExcess(item));
    const reason = excessReasons[itemId]?.trim() ?? '';
    if (!reason) throw new Error('Informe o motivo para solicitar a destinação do excesso.');
    await requestExcessDisposition(receipt!.id, itemId, quantity, reason);
    setExcessQuantities((current) => { const next = { ...current }; delete next[itemId]; return next; });
    setExcessReasons((current) => { const next = { ...current }; delete next[itemId]; return next; });
    setReceipt(await getReceipt(receipt!.id));
  });

  const decideExcess = (requestId: string | number, itemId: string, decision: 'marcar_para_entrega' | 'manter_segregado') => run(async () => {
    const reason = decisionReasons[String(requestId)]?.trim() ?? '';
    if (!reason) throw new Error('Informe o motivo da decisão do supervisor.');
    await decideExcessDisposition(receipt!.id, requestId, decision, reason);
    setReceipt(await getReceipt(receipt!.id));
  });

  const saveDiscrepancyTreatment = (itemId: string, discrepancyId: string | number, eventType: 'contato_depositante' | 'aguardando_retorno') => run(async () => {
    if (!receipt) return;
    await recordDiscrepancyTreatment(receipt.id, itemId, discrepancyId, { eventType, note: treatmentNotes[String(discrepancyId)]?.trim(), evidenceReference: treatmentEvidence[String(discrepancyId)]?.trim() });
    setReceipt(await getReceipt(receipt.id));
  });

  const saveDepositorDecision = (itemId: string, discrepancyId: string | number) => run(async () => {
    if (!receipt) return;
    const key = String(discrepancyId);
    await recordDepositorDecision(receipt.id, itemId, discrepancyId, {
      representative: depositorRepresentatives[key]?.trim() ?? '', decision: depositorDecisions[key]?.trim() ?? '',
      decisionReceivedAt: depositorDecisionTimes[key] || new Date().toISOString(), evidenceReference: depositorDecisionEvidence[key]?.trim() ?? '',
    });
    setReceipt(await getReceipt(receipt.id));
  });

  const putawayCondition = (itemId: string, item: Receipt['items'][number]): 'disponivel' | 'quarentena' | 'avariado' => {
    const excess = Number(item.receivedQuantity) > Number(item.expectedQuantity);
    return excess ? 'quarentena' : conditions[itemId] ?? (reasonCodes[itemId] === 'AVARIA' ? 'avariado' : reasonCodes[itemId] ? 'quarentena' : 'disponivel');
  };

  const savePutaway = (itemId: string) => run(async () => {
    const item = receipt!.items.find((candidate) => candidate.id === itemId)!;
    const quantity = Number(item.receivedQuantity);
    const excess = quantity > Number(item.expectedQuantity);
    const condition = putawayCondition(itemId, item);
    const key = putawayKeys[itemId] ?? createIdempotencyKey();
    setPutawayKeys((current) => ({ ...current, [itemId]: key }));
    await putawayReceiptItem(receipt!.id, itemId, {
      addressId: addresses[itemId]?.trim() ?? '', quantity,
      condition,
      ...(condition !== 'disponivel' ? { reason: excess ? 'Excesso segregado aguardando decisão do supervisor.' : `${reasonCodes[itemId] || 'Produto segregado'} aguardando tratativa.` } : {}),
    }, key);
    setPutawayKeys((current) => { const next = { ...current }; delete next[itemId]; return next; });
    setReceipt(await getReceipt(receipt!.id));
  });

  const finishReceipt = () => run(async () => {
    const key = completionKey || createIdempotencyKey();
    setCompletionKey(key);
    await completeReceipt(receipt!.id, key);
    setCompletionKey('');
    setReceipt(null); await refresh();
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ Voltar</Text></Pressable>
        <Text style={styles.eyebrow}>OPERAÇÃO DE ENTRADA</Text>
        <Text style={styles.title}>Agendamentos e recebimentos</Text>
        <Text style={styles.subtitle}>Selecione depositante, armazém, produtos e endereços autorizados. O comprovante é registrado por referência nesta versão.</Text>
        {!!error && <Text accessibilityRole="alert" style={styles.message}>{error}</Text>}
        {countDrafts.length > 0 && <View style={styles.card}><Text style={styles.cardTitle}>Rascunhos locais pendentes</Text>{countDrafts.map((draft, index) => {
          const earlierDraftExists = countDrafts.slice(0, index).some((entry) => entry.receiptId === draft.receiptId && entry.itemId === draft.itemId);
          return <View key={draft.operationId} style={styles.draft}><Text style={styles.draftTitle}>NÃO ENVIADO — recebimento {draft.receiptId}, item {draft.itemId}</Text><Text style={styles.note}>Quantidade {draft.quantity} · salvo {new Date(draft.savedAt).toLocaleString()}</Text><Action title="Enviar à API" onPress={() => sendCountDraft(draft)} disabled={busy || earlierDraftExists} /></View>;
        })}</View>}
        {receipt ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Recebimento {receipt.id} · {receipt.status}</Text>
            {receipt.items.map((item) => (
              <View key={item.id} style={styles.item}>
                <Text style={styles.label}>Produto {item.productId} · esperado {item.expectedQuantity} {item.unit}</Text>
                {item.receivedQuantity === null ? <>
                  <Field label="Quantidade física" value={counts[item.id] ?? ''} onChangeText={(value) => setCounts((current) => ({ ...current, [item.id]: value }))} keyboardType="decimal-pad" />
                  <Field label="Observação da divergência (opcional)" value={notes[item.id] ?? ''} onChangeText={(value) => setNotes((current) => ({ ...current, [item.id]: value }))} />
                  <Text style={styles.fieldLabel}>Tipo, se identificado</Text>
                  <View style={styles.chips}>{discrepancyOptions.map((option) => <Pressable key={option.code || 'none'} onPress={() => setReasonCodes((current) => ({ ...current, [item.id]: option.code }))} style={[styles.chip, (reasonCodes[item.id] ?? '') === option.code && styles.chipSelected]}><Text style={[styles.chipText, (reasonCodes[item.id] ?? '') === option.code && styles.chipTextSelected]}>{option.label}</Text></Pressable>)}</View>
                  <Action title="Registrar conferência" onPress={() => saveCount(item.id)} disabled={busy || counts[item.id] === undefined || counts[item.id] === ''} />
                </> : <>
                  <Text style={styles.note}>Conferido: {item.receivedQuantity} {item.unit}{item.discrepancies?.length ? ` · ${item.discrepancies.join(', ')}` : ''}</Text>
                  {(item.discrepancyRecords ?? []).map((discrepancy) => <View key={String(discrepancy.id)} style={styles.draft}>
                    <Text style={styles.label}>{discrepancy.reasonCode} · {discrepancy.status.replaceAll('_', ' ')}</Text>
                    {discrepancy.treatmentHistory.map((event) => <Text key={String(event.id)} style={styles.note}>{new Date(event.recordedAt).toLocaleString()} · {event.eventType.replaceAll('_', ' ')}{event.note ? ` · ${event.note}` : ''}{event.evidenceReference ? ` · evidência: ${event.evidenceReference}` : ''}{event.depositorRepresentative ? ` · representante: ${event.depositorRepresentative}` : ''}{event.depositorDecision ? ` · decisão recebida: ${event.depositorDecision}` : ''}</Text>)}
                    {capabilities.canTreatDiscrepancies && <>
                      <Field label="Registro da tratativa" value={treatmentNotes[String(discrepancy.id)] ?? ''} onChangeText={(value) => setTreatmentNotes((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Field label="Referência de evidência (opcional)" value={treatmentEvidence[String(discrepancy.id)] ?? ''} onChangeText={(value) => setTreatmentEvidence((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Action title="Registrar contato com depositante" onPress={() => saveDiscrepancyTreatment(item.id, discrepancy.id, 'contato_depositante')} disabled={busy || !treatmentNotes[String(discrepancy.id)]?.trim() && !treatmentEvidence[String(discrepancy.id)]?.trim()} />
                      <Action title="Aguardar retorno" secondary onPress={() => saveDiscrepancyTreatment(item.id, discrepancy.id, 'aguardando_retorno')} disabled={busy || !treatmentNotes[String(discrepancy.id)]?.trim() && !treatmentEvidence[String(discrepancy.id)]?.trim()} />
                    </>}
                    {capabilities.canRecordDepositorDecision && <>
                      <Field label="Representante autorizado do depositante" value={depositorRepresentatives[String(discrepancy.id)] ?? ''} onChangeText={(value) => setDepositorRepresentatives((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Field label="Decisão recebida (transcrição)" value={depositorDecisions[String(discrepancy.id)] ?? ''} onChangeText={(value) => setDepositorDecisions((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Field label="Data/hora da decisão (ISO 8601; vazio = agora)" value={depositorDecisionTimes[String(discrepancy.id)] ?? ''} onChangeText={(value) => setDepositorDecisionTimes((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Field label="Referência de evidência da decisão" value={depositorDecisionEvidence[String(discrepancy.id)] ?? ''} onChangeText={(value) => setDepositorDecisionEvidence((current) => ({ ...current, [String(discrepancy.id)]: value }))} />
                      <Action title="Registrar decisão recebida" secondary onPress={() => saveDepositorDecision(item.id, discrepancy.id)} disabled={busy || !depositorRepresentatives[String(discrepancy.id)]?.trim() || !depositorDecisions[String(discrepancy.id)]?.trim() || !depositorDecisionEvidence[String(discrepancy.id)]?.trim()} />
                    </>}
                    <Text style={styles.note}>A decisão fica registrada como histórico; não libera bloqueio nem altera estoque.</Text>
                  </View>)}
                  {Number(item.receivedQuantity) > Number(item.expectedQuantity) && <View style={styles.excessPanel}>
                    <Text style={styles.label}>Excesso: {Number(item.receivedQuantity) - Number(item.expectedQuantity)} {item.unit} · permanece segregado</Text>
                    {(item.excessRequests ?? []).map((excessRequest) => <View key={String(excessRequest.id)} style={styles.draft}>
                      <Text style={styles.note}>Solicitação {excessRequest.id}: {excessRequest.quantity} · {excessRequest.status.replaceAll('_', ' ')} · {excessRequest.requestReason}</Text>
                      {excessRequest.decisionReason && <Text style={styles.note}>Decisão: {excessRequest.decisionReason}</Text>}
                      {excessRequest.status === 'solicitada' && capabilities.canDecideExcessDisposition && <>
                        <Field label="Motivo da decisão do supervisor" value={decisionReasons[String(excessRequest.id)] ?? ''} onChangeText={(value) => setDecisionReasons((current) => ({ ...current, [String(excessRequest.id)]: value }))} />
                        <Action title="Marcar para entrega futura" onPress={() => decideExcess(excessRequest.id, item.id, 'marcar_para_entrega')} disabled={busy || !decisionReasons[String(excessRequest.id)]?.trim()} />
                        <Action title="Manter segregado" secondary onPress={() => decideExcess(excessRequest.id, item.id, 'manter_segregado')} disabled={busy || !decisionReasons[String(excessRequest.id)]?.trim()} />
                      </>}
                    </View>)}
                    {capabilities.canRequestExcessDisposition && remainingExcess(item) > 0 && !(item.excessRequests ?? []).some((entry) => entry.status === 'solicitada') && <>
                      <Field label="Quantidade ainda não marcada para entrega" value={excessQuantities[item.id] ?? String(remainingExcess(item))} onChangeText={(value) => setExcessQuantities((current) => ({ ...current, [item.id]: value }))} keyboardType="decimal-pad" />
                      <Field label="Motivo para solicitar destinação" value={excessReasons[item.id] ?? ''} onChangeText={(value) => setExcessReasons((current) => ({ ...current, [item.id]: value }))} />
                      <Action title="Solicitar decisão do supervisor" secondary onPress={() => requestExcess(item.id)} disabled={busy || !excessReasons[item.id]?.trim()} />
                    </>}
                    <Text style={styles.note}>A marcação autoriza a entrega futura, mas não libera saldo nem registra saída.</Text>
                  </View>}
                  <Text style={styles.fieldLabel}>Endereço de destino</Text>
                  <View style={styles.chips}>{addressOptions.filter((address) => putawayCondition(item.id, item) === 'disponivel' ? address.areaType === 'armazenagem' && address.type === 'posicao' : address.areaType === 'quarentena').map((address) => <Pressable key={address.id} onPress={() => setAddresses((current) => ({ ...current, [item.id]: address.id }))} style={[styles.chip, addresses[item.id] === address.id && styles.chipSelected]}><Text style={styles.chipText}>{address.code} · {address.type}</Text></Pressable>)}</View>
                  {Number(item.receivedQuantity) <= Number(item.expectedQuantity) && <View style={styles.chips}>{(['disponivel','quarentena','avariado'] as const).map((condition) => <Pressable key={condition} onPress={() => setConditions((current) => ({ ...current, [item.id]: condition }))} style={[styles.chip, (conditions[item.id] ?? (reasonCodes[item.id] ? (reasonCodes[item.id] === 'AVARIA' ? 'avariado' : 'quarentena') : 'disponivel')) === condition && styles.chipSelected]}><Text style={styles.chipText}>{condition}</Text></Pressable>)}</View>}
                  <Action title={Number(item.receivedQuantity) > Number(item.expectedQuantity) ? 'Endereçar em quarentena' : 'Endereçar no estoque'} onPress={() => savePutaway(item.id)} disabled={busy || !addresses[item.id]} />
                </>}
              </View>
            ))}
            <Action title="Concluir recebimento" onPress={finishReceipt} disabled={busy || countDrafts.some((draft) => draft.receiptId === receipt.id) || receipt.items.some((item) => item.receivedQuantity === null)} />
            <Action title="Fechar detalhe" secondary onPress={() => setReceipt(null)} disabled={busy} />
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Novo agendamento</Text>
              <Text style={styles.fieldLabel}>Depositante</Text>
              <View style={styles.chips}>{depositors.map((depositor) => <Pressable key={depositor.id} onPress={() => void chooseDepositor(depositor.id)} style={[styles.chip, depositorId === depositor.id && styles.chipSelected]}><Text style={styles.chipText}>{depositor.name}</Text></Pressable>)}</View>
              {!!depositorId && <><Text style={styles.fieldLabel}>Armazém</Text><View style={styles.chips}>{warehouses.map((warehouse) => <Pressable key={warehouse.id} onPress={() => setWarehouseId(warehouse.id)} style={[styles.chip, warehouseId === warehouse.id && styles.chipSelected]}><Text style={styles.chipText}>{warehouse.code} · {warehouse.name}</Text></Pressable>)}</View></>}
              <Field label="Início ISO 8601" value={startsAt} onChangeText={setStartsAt} autoCapitalize="none" placeholder="2026-12-02T10:00:00-03:00" />
              <Field label="Fim ISO 8601" value={endsAt} onChangeText={setEndsAt} autoCapitalize="none" placeholder="2026-12-02T11:00:00-03:00" />
              <Field label="Referências das NFs (separadas por vírgula)" value={invoiceRefs} onChangeText={setInvoiceRefs} />
              <Field label="Referência do comprovante" value={proofRef} onChangeText={setProofRef} />
              <Action title="Criar agendamento" onPress={submitAppointment} disabled={busy || !depositorId || !warehouseId || !startsAt || !endsAt || !invoiceRefs || !proofRef} />
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Agendamentos</Text>
              {loading ? <ActivityIndicator color="#19365d" /> : appointments.length ? appointments.map((appointment) => (
                <View style={styles.item} key={appointment.id}>
                  <Text style={styles.label}>#{appointment.id} · {appointment.depositorName ?? `Depositante ${appointment.depositorId}`}</Text>
                  <Text style={styles.note}>{appointment.startsAt} · {appointment.status}</Text>
                  {selectedAppointment?.id === appointment.id && <>{lines.map((line, index) => <View key={`line-${index}`} style={styles.item}>
                    <Text style={styles.label}>Item {index + 1}</Text>
                    <Text style={styles.fieldLabel}>Produto</Text><View style={styles.chips}>{products.map((product) => <Pressable key={product.id} onPress={() => setLines((current) => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, productId: product.id, unit: product.unit ?? 'un' } : entry))} style={[styles.chip, line.productId === product.id && styles.chipSelected]}><Text style={styles.chipText}>{product.code} · {product.name}</Text></Pressable>)}</View>
                    <View style={styles.row}><View style={styles.half}><Field label="Quantidade" value={line.expected} onChangeText={(value) => setLines((current) => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, expected: value } : entry))} keyboardType="decimal-pad" /></View><View style={styles.half}><Field label="Unidade base" value={line.unit} editable={false} /></View></View>
                    <Field label={`Lote${products.find((product) => product.id === line.productId)?.controlsLot ? ' (obrigatório)' : ' (opcional)'}`} value={line.lot} onChangeText={(value) => setLines((current) => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, lot: value } : entry))} />
                    <Field label={`Validade AAAA-MM-DD${products.find((product) => product.id === line.productId)?.controlsExpiry ? ' (obrigatória)' : ' (opcional)'}`} value={line.expiry} onChangeText={(value) => setLines((current) => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, expiry: value } : entry))} />
                    <Field label={`Número de série${products.find((product) => product.id === line.productId)?.controlsSerial ? ' (obrigatório; quantidade 1)' : ' (opcional)'}`} value={line.serialNumber} onChangeText={(value) => setLines((current) => current.map((entry, lineIndex) => lineIndex === index ? { ...entry, serialNumber: value } : entry))} />
                  </View>)}
                  <Action title="Adicionar item" secondary onPress={() => setLines((current) => [...current, { productId: '', expected: '1', unit: 'un', lot: '', expiry: '', serialNumber: '' }])} />
                  <Action title="Iniciar recebimento" onPress={() => beginReceipt(String(appointment.id))} disabled={busy || !lines.some((line) => line.productId.trim() && line.expected) || !['agendado','confirmado'].includes(appointment.status)} />
                  </>}
                  {!selectedAppointment && <Action title="Preparar recebimento" onPress={() => prepareReceipt(appointment)} disabled={busy || !['agendado','confirmado'].includes(appointment.status)} />}
                </View>
              )) : <Text style={styles.note}>Nenhum agendamento encontrado.</Text>}
              <Action title="Atualizar lista" secondary onPress={() => void refresh()} disabled={busy} />
            </View>
          </>
        )}
        {busy && <ActivityIndicator style={styles.spinner} color="#19365d" />}
        <Text style={styles.footer}>A demonstração usa dados fictícios. No recebimento conectado, apenas a contagem pode ficar como rascunho local; movimentações exigem confirmação da API.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, ...input } = props;
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput {...input} style={styles.input} placeholderTextColor="#8996a8" autoCorrect={false} /></View>;
}

function Action({ title, onPress, disabled, secondary }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}><Text style={[styles.buttonText, secondary && styles.secondaryText]}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f4f6fa' }, page: { padding: 20, paddingBottom: 36, gap: 13 },
  back: { color: '#27629c', fontSize: 14, fontWeight: '700', paddingVertical: 8 }, eyebrow: { color: '#718097', fontSize: 11, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: '#152b49', fontSize: 25, fontWeight: '800' }, subtitle: { color: '#66758b', fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: 14, borderWidth: 1, gap: 12, padding: 15 }, cardTitle: { color: '#20344f', fontSize: 17, fontWeight: '800' },
  field: { gap: 5 }, fieldLabel: { color: '#34445b', fontSize: 12, fontWeight: '700' }, input: { backgroundColor: '#fff', borderColor: '#dce3ec', borderRadius: 9, borderWidth: 1, color: '#172b4d', minHeight: 44, paddingHorizontal: 11 },
  button: { alignItems: 'center', backgroundColor: '#19365d', borderRadius: 9, justifyContent: 'center', minHeight: 45, paddingHorizontal: 10 }, buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' }, secondary: { backgroundColor: '#eaf0f8', borderColor: '#d3deed', borderWidth: 1 }, secondaryText: { color: '#1d426d' }, disabled: { opacity: 0.5 },
  item: { borderTopColor: '#edf1f5', borderTopWidth: 1, gap: 9, paddingTop: 12 }, label: { color: '#293d59', fontSize: 13, fontWeight: '700' }, note: { color: '#748198', fontSize: 12, lineHeight: 18 }, row: { flexDirection: 'row', gap: 10 }, half: { flex: 1 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, chip: { borderColor: '#d3deed', borderRadius: 15, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 6 }, chipSelected: { backgroundColor: '#dce9f7', borderColor: '#19365d' }, chipText: { color: '#42556f', fontSize: 11, fontWeight: '700' }, chipTextSelected: { color: '#19365d' }, message: { backgroundColor: '#fff6dd', borderRadius: 9, color: '#785815', fontSize: 13, padding: 11 }, spinner: { margin: 8 }, footer: { color: '#8995a7', fontSize: 11, lineHeight: 16, textAlign: 'center' }, draft: { backgroundColor: '#fff6dd', borderColor: '#e6c96b', borderRadius: 9, borderWidth: 1, gap: 8, padding: 10 }, draftTitle: { color: '#785815', fontSize: 12, fontWeight: '900' }, excessPanel: { backgroundColor: '#f8f1de', borderColor: '#e6d5a3', borderRadius: 10, borderWidth: 1, gap: 9, padding: 10 },
});
