// Laboratorul 6, exercițiul 1: crearea contului și emiterea tokenului, montate la /api/auth
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../db.js'

const router = Router()

const MESAJ_ESEC = 'Email sau parolă greșite.'

// Un hash calculat o singură dată, la pornire, cu care se compară când emailul nu există.
// Așa ambele situații de eșec rulează bcrypt.compare și durează la fel de mult,
// deci nici timpul răspunsului nu spune dacă adresa are cont.
const HASH_FALS = bcrypt.hashSync('parola-care-nu-exista', 10)

// Exercițiul 1b: înregistrarea
router.post('/inregistrare', async (req, res) => {
  const { email, parola } = req.body ?? {}

  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ eroare: 'Emailul trebuie să conțină @.' })
  }

  if (typeof parola !== 'string' || parola.length < 8) {
    return res.status(400).json({ eroare: 'Parola trebuie să aibă cel puțin 8 caractere.' })
  }

  const emailCurat = email.trim().toLowerCase()
  // Costul 10 înseamnă 2^10 treceri. Pentru fișă, punctul 2.3, se pune temporar 12.
  const hash = await bcrypt.hash(parola, 10)

  try {
    const [rezultat] = await pool.query(
      'INSERT INTO utilizatori (email, parola_hash) VALUES (?, ?)',
      [emailCurat, hash],
    )

    res.status(201).json({ id: String(rezultat.insertId), email: emailCurat })
  } catch (error) {
    // constrângerea UNIQUE din tabelă oprește al doilea cont cu aceeași adresă
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ eroare: 'Există deja un cont cu acest email.' })
    }

    throw error // orice altă eroare devine 500
  }
})

// Exercițiul 1c: autentificarea
router.post('/autentificare', async (req, res) => {
  const { email, parola } = req.body ?? {}

  if (typeof email !== 'string' || typeof parola !== 'string') {
    return res.status(401).json({ eroare: MESAJ_ESEC })
  }

  const [randuri] = await pool.query(
    'SELECT id, email, parola_hash FROM utilizatori WHERE email = ?',
    [email.trim().toLowerCase()],
  )

  const utilizator = randuri[0]

  // O singură ramură de eșec: același cod, același mesaj, aproape aceeași durată
  const corecta = await bcrypt.compare(parola, utilizator ? utilizator.parola_hash : HASH_FALS)

  if (!utilizator || !corecta) {
    return res.status(401).json({ eroare: MESAJ_ESEC })
  }

  // În token nu intră nimic secret: conținutul se citește fără cheie
  const token = jwt.sign(
    { sub: String(utilizator.id), email: utilizator.email },
    process.env.JWT_SECRET,
    { expiresIn: '2h' },
  )

  res.json({ token, email: utilizator.email })
})

export default router
