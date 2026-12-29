# ADR 03: Los cálculos viven en `domain/`

**Estado:** aceptada (2026-12-27) · **Origen:** zam-backend D9

El reparto, la propina, las transferencias y los puntajes son funciones puras en `domain/`: no importan React, clientes de red ni hooks, y tienen pruebas unitarias.

A diferencia de Zam, el navegador sí calcula el reparto, porque Divider no tiene un backend propio que lo haga.
