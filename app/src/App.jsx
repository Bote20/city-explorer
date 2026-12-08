import { useEffect, useState } from 'react'
import { getNevizitate, totalZile } from './utils/destinatii.js'
import {
  getDestinatii, postDestinatie, patchVizitat, stergeDestinatie,
} from './api/destinatii.js'
import { citesteSesiune, scrieSesiune, stergeSesiune } from './sesiune.js'
import ListaDestinatii from './components/ListaDestinatii.jsx'
import FormularDestinatie from './components/FormularDestinatie.jsx'
import Rezumat from './components/Rezumat.jsx'
import Cautare from './components/Cautare.jsx'
import PanouStatistici from './components/PanouStatistici.jsx'
import PaginaAutentificare from './components/PaginaAutentificare.jsx'
import BaraCont from './components/BaraCont.jsx'
import './App.css'

// Laboratorul 6, exercițiul 3f: textul afișat când serverul refuză o scriere
function explica(error) {
  if (error.message.includes('401')) {
    return 'Serverul a refuzat operația: sesiunea nu este valabilă.'
  }

  return `Operația nu a reușit: ${error.message}`
}

export default function App() {
  // Laboratorul 6, exercițiul 3c: sesiunea, citită o singură dată, la pornire
  const [sesiune, setSesiune] = useState(citesteSesiune)

  const [destinatii, setDestinatii] = useState([])
  const [incarcare, setIncarcare] = useState(true)
  // eroarea la încărcarea listei: înlocuiește toată pagina
  const [eroare, setEroare] = useState(null)
  // Laboratorul 6, exercițiul 3f: eroarea unei operații de scriere, afișată ca un rând
  const [mesajOperatie, setMesajOperatie] = useState(null)
  const [seTrimite, setSeTrimite] = useState(false)
  const [cautare, setCautare] = useState('')

  useEffect(() => {
    async function incarca() {
      try {
        const date = await getDestinatii()
        setDestinatii(date)
      } catch (error) {
        setEroare(error.message)
      } finally {
        setIncarcare(false)
      }
    }

    incarca()
  }, [])

  function handleIntrare(token, email) {
    const noua = { rol: 'utilizator', email, token }
    scrieSesiune(noua)
    setSesiune(noua)
    setMesajOperatie(null)
  }

  function handleVizitator() {
    const noua = { rol: 'vizitator' }
    scrieSesiune(noua)
    setSesiune(noua)
    setMesajOperatie(null)
  }

  function handleIesire() {
    stergeSesiune()
    setSesiune(null)
    setMesajOperatie(null)
  }

  async function handleToggle(id) {
    const destinatie = destinatii.find((d) => d.id === id)
    try {
      const salvata = await patchVizitat(id, !destinatie.vizitat, sesiune.token)
      setDestinatii((curent) => curent.map((d) => (d.id === id ? salvata : d)))
      setMesajOperatie(null)
    } catch (error) {
      setMesajOperatie(explica(error))
    }
  }

  async function handleAdd(destinatie) {
    setSeTrimite(true)
    try {
      const salvata = await postDestinatie(destinatie, sesiune.token)
      setDestinatii((curent) => [...curent, salvata])
      setMesajOperatie(null)
      return true
    } catch (error) {
      setMesajOperatie(explica(error))
      return false
    } finally {
      setSeTrimite(false)
    }
  }

  // Laboratorul 6, exercițiul 3d: cardul dispare doar după ce serverul a confirmat
  async function handleSterge(id) {
    try {
      await stergeDestinatie(id, sesiune.token)
      setDestinatii((curent) => curent.filter((d) => d.id !== id))
      setMesajOperatie(null)
    } catch (error) {
      setMesajOperatie(explica(error))
    }
  }

  // Ecranul de autentificare: întoarcerea devreme stă după toate hook-urile
  if (!sesiune) {
    return <PaginaAutentificare onIntrare={handleIntrare} onVizitator={handleVizitator} />
  }

  // Laboratorul 6, exercițiul 3e: calculat la fiecare randare
  const autentificat = sesiune.rol === 'utilizator'

  const text = cautare.trim().toLowerCase()
  const afisate = destinatii.filter(
    (d) => d.oras.toLowerCase().includes(text) || d.tara.toLowerCase().includes(text),
  )

  const nevizitate = getNevizitate(destinatii)

  let continut
  if (incarcare) {
    continut = <p className="stare">Se încarcă destinațiile...</p>
  } else if (eroare) {
    continut = <p className="stare eroare">A apărut o eroare: {eroare}</p>
  } else {
    continut = (
      <>
        <Rezumat
          total={destinatii.length}
          nevizitate={nevizitate.length}
          zile={totalZile(nevizitate)}
        />

        {autentificat ? (
          <FormularDestinatie onAdd={handleAdd} seTrimite={seTrimite} />
        ) : (
          <p className="doar-citire">
            Ești vizitator. Intră în cont ca să adaugi, să marchezi sau să ștergi destinații.
          </p>
        )}

        {mesajOperatie && <p className="stare eroare">{mesajOperatie}</p>}

        <Cautare valoare={cautare} onChange={setCautare} />
        <PanouStatistici />

        {destinatii.length === 0 && (
          <p className="gol">Nu există încă nicio destinație.</p>
        )}
        {destinatii.length > 0 && afisate.length === 0 && (
          <p className="gol">Niciun rezultat pentru «{cautare.trim()}».</p>
        )}
        {afisate.length > 0 && (
          <ListaDestinatii
            destinatii={afisate}
            onToggle={handleToggle}
            onSterge={handleSterge}
            autentificat={autentificat}
          />
        )}
      </>
    )
  }

  return (
    <main>
      <h1>City Explorer</h1>
      <BaraCont sesiune={sesiune} onIesire={handleIesire} />
      {continut}
    </main>
  )
}
