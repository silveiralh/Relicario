// Configuração pública do projeto Firebase (não é segredo: quem protege os dados são
// as regras do Firestore em firestore.rules). Sem ela, o jogo esconde o login e
// continua salvando só no navegador.
import type { FirebaseOptions } from 'firebase/app';

export const FIREBASE_CONFIG: FirebaseOptions | null = null;
