-- Administrador inicial: se vincula a su cuenta de Firebase en el primer ingreso.
INSERT INTO usuario (email, nombres, rol) VALUES ('jose.leon.27@unsch.edu.pe', 'José Helder León Cárdenas', 'ADMIN')
ON CONFLICT(email) DO UPDATE SET rol = 'ADMIN', activo = 1;
