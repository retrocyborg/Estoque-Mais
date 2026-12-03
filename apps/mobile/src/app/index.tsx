import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { AuthSession, changePassword, checkApiHealth, enterLocalDemo, getApiBaseUrl, getApiHealthError, initializeApiBaseUrl, login, logout, restoreSession, saveApiBaseUrl } from '../lib/api';

type HealthResult = 'checking' | 'online' | 'offline' | 'timeout' | 'invalid';

const DEMO_STOCK = [
  { code: 'SKU-1048', name: 'Caixa organizadora', location: 'A-01-03', quantity: '128 un' },
  { code: 'SKU-2086', name: 'Fita adesiva marrom', location: 'A-02-01', quantity: '64 un' },
  { code: 'SKU-3312', name: 'Envelope de segurança', location: 'B-01-06', quantity: '42 un' },
];

export default function HomeScreen() {
  const [health, setHealth] = useState<HealthResult>('checking');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [accountNotice, setAccountNotice] = useState('');
  const [apiAddress, setApiAddress] = useState(getApiBaseUrl());
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [apiSettingsError, setApiSettingsError] = useState('');
  const [apiSettingsNotice, setApiSettingsNotice] = useState('');

  const checkHealth = useCallback(async () => {
    setHealth('checking');
    try {
      await checkApiHealth();
      setHealth('online');
    } catch (error) {
      const failure = getApiHealthError(error);
      setHealth(failure === 'timeout' ? 'timeout' : failure === 'invalid-response' ? 'invalid' : 'offline');
    }
  }, []);

  const saveApiSettings = useCallback(async () => {
    setBusy(true);
    setApiSettingsError('');
    setApiSettingsNotice('');
    try {
      const savedAddress = await saveApiBaseUrl(apiAddress);
      setApiAddress(savedAddress);
      await checkApiHealth();
      setHealth('online');
      setApiSettingsNotice('Endereço salvo. A API respondeu.');
    } catch (error) {
      const failure = getApiHealthError(error);
      setHealth(failure === 'timeout' ? 'timeout' : failure === 'invalid-response' ? 'invalid' : 'offline');
      setApiSettingsError(error instanceof Error ? error.message : 'Não foi possível validar o endereço da API.');
    } finally {
      setBusy(false);
    }
  }, [apiAddress]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const savedAddress = await initializeApiBaseUrl();
        if (!active) return;
        setApiAddress(savedAddress);
        const [healthResult, sessionResult] = await Promise.allSettled([checkApiHealth(), restoreSession()]);
        if (!active) return;
        if (healthResult.status === 'fulfilled') setHealth('online');
        else {
          const failure = getApiHealthError(healthResult.reason);
          setHealth(failure === 'timeout' ? 'timeout' : failure === 'invalid-response' ? 'invalid' : 'offline');
        }
        if (sessionResult.status === 'fulfilled') setSession(sessionResult.value);
        else setAccountNotice('Não foi possível restaurar a sessão. Entre novamente.');
      } catch {
        if (active) setApiSettingsError('Não foi possível carregar a configuração salva da API.');
      } finally {
        if (active) setRestoring(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const submitLogin = useCallback(async (credentials: { cnpj: string; email: string; password: string }) => {
    setBusy(true);
    setFormError('');
    setAccountNotice('');
    try {
      const nextSession = await login(credentials);
      setSession(nextSession);
      setPassword('');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  }, []);

  const enterDemo = useCallback(() => {
    setBusy(true);
    setFormError('');
    setAccountNotice('');
    void enterLocalDemo().then(setSession).catch(() => {
      setFormError('Não foi possível iniciar a demonstração offline neste dispositivo.');
    }).finally(() => setBusy(false));
  }, []);

  const submitPasswordChange = useCallback(async () => {
    if (!session) return;
    setBusy(true);
    setFormError('');
    if (newPassword.length < 15 || newPassword.length > 128) {
      setFormError('A nova senha deve ter entre 15 e 128 caracteres.');
      setBusy(false);
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('A confirmação não corresponde à nova senha.');
      setBusy(false);
      return;
    }
    try {
      await changePassword(currentPassword, newPassword);
      setSession({ ...session, identity: { ...session.identity, mustChangePassword: false } });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setAccountNotice('Senha alterada. As outras sessões foram encerradas.');
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Não foi possível alterar a senha.');
    } finally {
      setBusy(false);
    }
  }, [session, currentPassword, newPassword, confirmPassword]);

  const signOut = useCallback(async () => {
    setBusy(true);
    try {
      await logout();
      setAccountNotice('');
    } catch {
      setAccountNotice('A sessão local foi apagada; a API não confirmou o encerramento remoto.');
    } finally {
      setSession(null);
      setPassword('');
      setBusy(false);
    }
  }, []);

  const healthLabel = health === 'online' ? 'API conectada' : health === 'checking' ? 'Conferindo API' : 'API sem conexão';
  const online = health === 'online';

  if (session?.identity.mustChangePassword) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.loginPage} keyboardShouldPersistTaps="handled">
            <Text style={styles.eyebrow}>SEGURANÇA DA CONTA</Text>
            <Text style={styles.loginTitle}>Crie sua senha pessoal</Text>
            <Text style={styles.loginSubtitle}>Para continuar, altere a senha temporária. Use entre 15 e 128 caracteres.</Text>
            <View style={styles.form}>
              <Field label="Senha atual" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
              <Field label="Nova senha" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
              <Field label="Confirme a nova senha" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
              {!!formError && <Text accessibilityRole="alert" style={styles.errorText}>{formError}</Text>}
              {!!accountNotice && <Text style={styles.noticeText}>{accountNotice}</Text>}
              <Pressable accessibilityRole="button" onPress={() => void submitPasswordChange()} disabled={busy || !currentPassword || !newPassword || !confirmPassword} style={[styles.primaryButton, (busy || !currentPassword || !newPassword || !confirmPassword) && styles.disabled]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Alterar senha</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void signOut()} disabled={busy} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Encerrar sessão</Text></Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (restoring) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.centered}><ActivityIndicator size="large" color={colors.navy} /><Text style={styles.muted}>Preparando sessão...</Text></View>
      </SafeAreaView>
    );
  }

  if (session) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.page}>
          {(session.mode === 'demonstration' || session.mode === 'local-demo') && (
            <View style={styles.demoBanner}>
              <Text style={styles.demoBannerTitle}>{session.mode === 'local-demo' ? 'MODO OFFLINE · DEMONSTRAÇÃO' : 'MODO DEMONSTRAÇÃO'}</Text>
              <Text style={styles.demoBannerText}>{session.mode === 'local-demo' ? 'Funciona sem API ou internet. Conta e saldos são fictícios; nenhuma operação altera dados reais.' : 'Conta e saldos fictícios. Nenhuma operação altera um banco ou estoque real.'}</Text>
            </View>
          )}
          <View style={styles.topBar}>
            <View><Text style={styles.eyebrow}>ESTOQUE MAIS · OPERAÇÃO</Text><Text style={styles.heading}>Visão geral</Text></View>
            <Pressable accessibilityRole="button" onPress={() => void signOut()} disabled={busy} style={styles.avatar}><Text style={styles.avatarText}>{session.identity.name.slice(0, 1).toUpperCase()}</Text></Pressable>
          </View>
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeLabel}>Olá,</Text>
            <Text style={styles.welcomeName}>{session.identity.name}</Text>
            <Text style={styles.welcomeSub}>{session.identity.email}</Text>
          </View>
          {!!accountNotice && <Text style={styles.noticeText}>{accountNotice}</Text>}
          <View style={styles.healthPill}><View style={[styles.healthDot, online ? styles.healthDotOn : styles.healthDotOff]} /><Text style={styles.healthText}>{healthLabel}</Text><Pressable onPress={() => void checkHealth()}><Text style={styles.refreshText}>Atualizar</Text></Pressable></View>
          <ApiServerSettings value={apiAddress} onChange={setApiAddress} open={apiSettingsOpen} onToggle={() => { setApiSettingsOpen(!apiSettingsOpen); setApiSettingsError(''); setApiSettingsNotice(''); }} onSave={() => void saveApiSettings()} onCancel={() => { setApiSettingsOpen(false); setApiAddress(getApiBaseUrl()); setApiSettingsError(''); setApiSettingsNotice(''); }} busy={busy} error={apiSettingsError} notice={apiSettingsNotice} />
          <Text style={styles.sectionTitle}>Resumo do armazém</Text>
          <View style={styles.metricRow}>
            <Metric label="Produtos" value="234" tone="blue" />
            <Metric label="Posições" value="86" tone="green" />
          </View>
          <View style={styles.metricRow}>
            <Metric label="Recebimentos" value="7" caption="em andamento" tone="amber" />
            <Metric label="Reservas" value="12" caption="ativas" tone="violet" />
          </View>
          {session.mode === 'authenticated' && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/agendamentos' } as never)} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Agendamentos e recebimentos</Text></Pressable>}
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Estoque recente</Text><Text style={styles.demoOnly}>DADOS EXEMPLO</Text></View>
          <View style={styles.stockCard}>
            {DEMO_STOCK.map((item, index) => (
              <View key={item.code} style={[styles.stockItem, index === 0 && styles.stockItemFirst]}>
                <View style={styles.stockIcon}><Text style={styles.stockIconText}>□</Text></View>
                <View style={styles.stockInfo}><Text style={styles.stockName}>{item.name}</Text><Text style={styles.stockMeta}>{item.code} · {item.location}</Text></View>
                <Text style={styles.stockQuantity}>{item.quantity}</Text>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => void signOut()} disabled={busy} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{busy ? 'Saindo...' : 'Encerrar sessão'}</Text></Pressable>
          <Text style={styles.footer}>Demonstração técnica · dados de estoque simulados</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.loginPage} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Text style={styles.brandGlyph}>E</Text></View>
          <Text style={styles.eyebrow}>GESTÃO DE ARMAZÉM</Text>
          <Text style={styles.loginTitle}>Acesse sua operação</Text>
          <Text style={styles.loginSubtitle}>Entre com sua conta interna para acompanhar o estoque.</Text>
          <View style={styles.healthPill}><View style={[styles.healthDot, online ? styles.healthDotOn : health === 'checking' ? styles.healthDotWait : styles.healthDotOff]} /><Text style={styles.healthText}>{healthLabel}</Text><Pressable onPress={() => void checkHealth()}><Text style={styles.refreshText}>Verificar</Text></Pressable></View>
          <View style={styles.form}>
            <Field label="CNPJ da empresa" value={cnpj} onChangeText={setCnpj} placeholder="00.000.000/0000-00" keyboardType="number-pad" autoCapitalize="none" />
            <Field label="E-mail" value={email} onChangeText={setEmail} placeholder="nome@empresa.com.br" keyboardType="email-address" autoCapitalize="none" />
            <Field label="Senha" value={password} onChangeText={setPassword} placeholder="Digite sua senha" secureTextEntry />
            {!!formError && <Text accessibilityRole="alert" style={styles.errorText}>{formError}</Text>}
            {!!accountNotice && <Text style={styles.noticeText}>{accountNotice}</Text>}
            <Pressable accessibilityRole="button" onPress={() => void submitLogin({ cnpj, email, password })} disabled={busy || !cnpj || !email || !password} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (busy || !cnpj || !email || !password) && styles.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Entrar</Text>}
            </Pressable>
          </View>
          <View style={styles.divider}><View style={styles.dividerLine} /><Text style={styles.dividerText}>OU</Text><View style={styles.dividerLine} /></View>
          <Pressable accessibilityRole="button" onPress={enterDemo} disabled={busy} style={({ pressed }) => [styles.demoButton, pressed && styles.pressed, busy && styles.disabled]}>
            <Text style={styles.demoButtonText}>{busy ? 'Preparando demonstração...' : 'Demonstração offline'}</Text>
          </Pressable>
          <Text style={styles.demoHint}>Roda neste dispositivo sem API ou internet. Usa somente dados fictícios.</Text>
          <ApiServerSettings value={apiAddress} onChange={setApiAddress} open={apiSettingsOpen} onToggle={() => { setApiSettingsOpen(!apiSettingsOpen); setApiSettingsError(''); setApiSettingsNotice(''); }} onSave={() => void saveApiSettings()} onCancel={() => { setApiSettingsOpen(false); setApiAddress(getApiBaseUrl()); setApiSettingsError(''); setApiSettingsNotice(''); }} busy={busy} error={apiSettingsError} notice={apiSettingsNotice} />
          <Text style={styles.endpoint}>API · {getApiBaseUrl()}</Text>
          <Text style={styles.footer}>Conexão demonstrativa · sessão segura no dispositivo</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, ...inputProps } = props;
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput {...inputProps} style={styles.input} placeholderTextColor="#8996a8" autoCorrect={false} /></View>;
}

function ApiServerSettings(props: {
  value: string; onChange: (value: string) => void; open: boolean; onToggle: () => void;
  onSave: () => void; onCancel: () => void; busy: boolean; error: string; notice: string;
}) {
  return (
    <View style={styles.apiSettings}>
      <Pressable accessibilityRole="button" onPress={props.onToggle} style={styles.apiSettingsToggle}>
        <Text style={styles.apiSettingsToggleText}>{props.open ? 'Fechar configuração do servidor' : 'Configurar servidor da API'}</Text>
      </Pressable>
      {props.open && (
        <View style={styles.apiSettingsCard}>
          <Text style={styles.apiSettingsHelp}>Cole o endereço HTTPS do túnel ou servidor. HTTP só é aceito para localhost.</Text>
          <Field label="Endereço base da API" value={props.value} onChangeText={props.onChange} placeholder="https://seu-endereco/" autoCapitalize="none" keyboardType="url" />
          {!!props.error && <Text accessibilityRole="alert" style={styles.apiSettingsError}>{props.error}</Text>}
          {!!props.notice && <Text style={styles.apiSettingsNotice}>{props.notice}</Text>}
          <View style={styles.apiSettingsActions}>
            <Pressable accessibilityRole="button" onPress={props.onSave} disabled={props.busy || !props.value.trim()} style={[styles.apiSettingsSave, (props.busy || !props.value.trim()) && styles.disabled]}>
              {props.busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.apiSettingsSaveText}>Salvar e verificar</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" onPress={props.onCancel} disabled={props.busy} style={styles.apiSettingsCancel}><Text style={styles.apiSettingsCancelText}>Cancelar</Text></Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

function Metric({ label, value, caption, tone }: { label: string; value: string; caption?: string; tone: 'blue' | 'green' | 'amber' | 'violet' }) {
  return <View style={styles.metricCard}><View style={[styles.metricAccent, styles[`accent_${tone}`]]} /><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricCaption}>{caption ?? 'cadastrados'}</Text></View>;
}

const colors = { navy: '#19365d' };
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f4f6fa' }, flex: { flex: 1 },
  loginPage: { flexGrow: 1, paddingHorizontal: 26, paddingTop: 38, paddingBottom: 24 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  brandMark: { alignItems: 'center', backgroundColor: '#19365d', borderRadius: 15, height: 54, justifyContent: 'center', marginBottom: 25, width: 54 }, brandGlyph: { color: '#fff', fontSize: 29, fontWeight: '800' },
  eyebrow: { color: '#718097', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  loginTitle: { color: '#152b49', fontSize: 29, fontWeight: '800', letterSpacing: -0.5, marginTop: 8 }, loginSubtitle: { color: '#66758b', fontSize: 15, lineHeight: 22, marginTop: 8, maxWidth: 310 },
  healthPill: { alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#fff', borderColor: '#e4e9f0', borderRadius: 20, borderWidth: 1, flexDirection: 'row', gap: 8, marginTop: 19, paddingHorizontal: 12, paddingVertical: 9 }, healthDot: { borderRadius: 5, height: 9, width: 9 }, healthDotOn: { backgroundColor: '#2b9960' }, healthDotOff: { backgroundColor: '#c84b45' }, healthDotWait: { backgroundColor: '#d3992f' }, healthText: { color: '#40516a', fontSize: 12, fontWeight: '700' }, refreshText: { color: '#27629c', fontSize: 12, fontWeight: '700', marginLeft: 4 },
  form: { gap: 15, marginTop: 25 }, field: { gap: 7 }, fieldLabel: { color: '#34445b', fontSize: 13, fontWeight: '700' }, input: { backgroundColor: '#fff', borderColor: '#dce3ec', borderRadius: 11, borderWidth: 1, color: '#172b4d', fontSize: 15, minHeight: 51, paddingHorizontal: 14 },
  primaryButton: { alignItems: 'center', backgroundColor: '#19365d', borderRadius: 11, justifyContent: 'center', marginTop: 3, minHeight: 52 }, primaryButtonText: { color: '#fff', fontSize: 15, fontWeight: '800' }, pressed: { opacity: 0.82 }, disabled: { opacity: 0.5 }, errorText: { color: '#ad342c', fontSize: 13, lineHeight: 19 }, noticeText: { color: '#596b81', fontSize: 13, lineHeight: 19 },
  divider: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 23 }, dividerLine: { backgroundColor: '#dce3ec', flex: 1, height: 1 }, dividerText: { color: '#8996a8', fontSize: 11, fontWeight: '700' }, demoButton: { alignItems: 'center', backgroundColor: '#eaf0f8', borderColor: '#d3deed', borderRadius: 11, borderWidth: 1, justifyContent: 'center', marginTop: 17, minHeight: 50 }, demoButtonText: { color: '#1d426d', fontSize: 14, fontWeight: '800' }, demoHint: { color: '#748198', fontSize: 12, lineHeight: 18, marginTop: 9, textAlign: 'center' }, endpoint: { color: '#8793a5', fontSize: 10, marginTop: 22, textAlign: 'center' }, apiSettings: { marginTop: 9 }, apiSettingsToggle: { alignSelf: 'center', paddingHorizontal: 8, paddingVertical: 8 }, apiSettingsToggleText: { color: '#3e648f', fontSize: 12, fontWeight: '700' }, apiSettingsCard: { backgroundColor: '#f7f9fc', borderColor: '#dce3ec', borderRadius: 11, borderWidth: 1, marginTop: 4, padding: 12 }, apiSettingsHelp: { color: '#66778e', fontSize: 11, lineHeight: 16, marginBottom: 8 }, apiSettingsActions: { flexDirection: 'row', gap: 10, marginTop: 10 }, apiSettingsSave: { alignItems: 'center', backgroundColor: '#19365d', borderRadius: 9, flex: 1, justifyContent: 'center', minHeight: 44 }, apiSettingsSaveText: { color: '#fff', fontSize: 12, fontWeight: '800' }, apiSettingsCancel: { alignItems: 'center', borderColor: '#ccd6e3', borderRadius: 9, borderWidth: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 }, apiSettingsCancelText: { color: '#42556f', fontSize: 12, fontWeight: '700' }, apiSettingsError: { color: '#a22f2f', fontSize: 11, marginTop: 6 }, apiSettingsNotice: { color: '#27734d', fontSize: 11, marginTop: 6 }, footer: { color: '#8995a7', fontSize: 11, marginTop: 'auto', paddingTop: 24, textAlign: 'center' }, muted: { color: '#63748b', fontSize: 14 },
  page: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 22 }, demoBanner: { backgroundColor: '#fff6dd', borderColor: '#edd28a', borderRadius: 12, borderWidth: 1, marginBottom: 19, padding: 13 }, demoBannerTitle: { color: '#785815', fontSize: 11, fontWeight: '900', letterSpacing: 1 }, demoBannerText: { color: '#735f31', fontSize: 12, lineHeight: 18, marginTop: 5 }, topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, heading: { color: '#152b49', fontSize: 28, fontWeight: '800', marginTop: 5 }, avatar: { alignItems: 'center', backgroundColor: '#dce9f7', borderRadius: 22, height: 44, justifyContent: 'center', width: 44 }, avatarText: { color: '#1f4b7a', fontSize: 18, fontWeight: '800' }, welcomeCard: { backgroundColor: '#19365d', borderRadius: 16, marginTop: 22, padding: 19 }, welcomeLabel: { color: '#d5e2f2', fontSize: 13 }, welcomeName: { color: '#fff', fontSize: 21, fontWeight: '800', marginTop: 3 }, welcomeSub: { color: '#d5e2f2', fontSize: 12, marginTop: 6 },
  sectionTitle: { color: '#20344f', fontSize: 17, fontWeight: '800', marginBottom: 12, marginTop: 23 }, metricRow: { flexDirection: 'row', gap: 12, marginBottom: 12 }, metricCard: { backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: 13, borderWidth: 1, flex: 1, minHeight: 115, overflow: 'hidden', padding: 14 }, metricAccent: { borderRadius: 2, height: 4, marginBottom: 11, width: 26 }, accent_blue: { backgroundColor: '#4587c8' }, accent_green: { backgroundColor: '#45a473' }, accent_amber: { backgroundColor: '#d49a36' }, accent_violet: { backgroundColor: '#8b78c9' }, metricLabel: { color: '#62738a', fontSize: 12, fontWeight: '700' }, metricValue: { color: '#1c324f', fontSize: 25, fontWeight: '800', marginTop: 5 }, metricCaption: { color: '#8995a6', fontSize: 11, marginTop: 2 }, sectionHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, demoOnly: { color: '#8e7a48', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 }, stockCard: { backgroundColor: '#fff', borderColor: '#e2e8f0', borderRadius: 13, borderWidth: 1, paddingHorizontal: 13 }, stockItem: { alignItems: 'center', borderTopColor: '#eef1f5', borderTopWidth: 1, flexDirection: 'row', gap: 11, paddingVertical: 14 }, stockItemFirst: { borderTopWidth: 0 }, stockIcon: { alignItems: 'center', backgroundColor: '#eff4fa', borderRadius: 9, height: 37, justifyContent: 'center', width: 37 }, stockIconText: { color: '#4378ad', fontSize: 21, fontWeight: '700' }, stockInfo: { flex: 1 }, stockName: { color: '#293d59', fontSize: 12, fontWeight: '700' }, stockMeta: { color: '#8692a3', fontSize: 10, marginTop: 4 }, stockQuantity: { color: '#253b59', fontSize: 12, fontWeight: '800' }, secondaryButton: { alignItems: 'center', borderColor: '#ccd6e3', borderRadius: 10, borderWidth: 1, justifyContent: 'center', marginTop: 20, minHeight: 47 }, secondaryButtonText: { color: '#42556f', fontSize: 14, fontWeight: '700' },
});
